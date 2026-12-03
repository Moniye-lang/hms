'use client';

import React, { useState, useMemo } from 'react';
import {
  UtensilsCrossed,
  ChefHat,
  Receipt,
  DollarSign,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  Filter,
  Layers,
  Sparkles,
  Sliders,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import { POSTerminal } from '@/components/pos/POSTerminal';
import { MenuItemModal } from '@/components/pos/MenuItemModal';
import { KDSKanban } from '@/components/kds/KDSKanban';
import { useHotelStore } from '@/store';
import { formatCurrency, formatTime } from '@/lib/formatters';
import type { MenuItem } from '@/store/types';

export default function RestaurantPage() {
  const store = useHotelStore();
  const orders = store.restaurantOrders;
  const menuItems = store.restaurantMenuItems;

  // Active sub-tab
  const [activeTab, setActiveTab] = useState<string>('dashboard');

  // Menu Management Sub-tab filters & modals
  const [menuCategoryFilter, setMenuCategoryFilter] = useState<string>('all');
  const [isMenuModalOpen, setIsMenuModalOpen] = useState<boolean>(false);
  const [itemToEdit, setItemToEdit] = useState<MenuItem | null>(null);

  // Tabs configuration
  const tabs: TabItem[] = [
    { id: 'dashboard', label: 'Operations Dashboard', icon: <TrendingUp className="w-4 h-4" /> },
    {
      id: 'kds',
      label: 'Kitchen Display (KDS)',
      icon: <ChefHat className="w-4 h-4" />,
      count: orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled').length,
    },
    { id: 'menu', label: 'Menu & Recipes', icon: <UtensilsCrossed className="w-4 h-4" /> },
    { id: 'pos', label: 'Staff POS Terminal', icon: <Receipt className="w-4 h-4" /> },
  ];

  // Dynamic Operational Metrics calculation
  const metrics = useMemo(() => {
    const totalOrders = orders.length;
    const completedOrders = orders.filter((o) => o.status === 'delivered').length;
    const pendingOrders = orders.filter((o) => o.status === 'pending').length;
    const preparingOrders = orders.filter((o) => o.status === 'preparing' || o.status === 'accepted').length;

    const totalSales = orders.reduce((sum, ord) => sum + ord.total, 0);
    const averageOrderValue = totalOrders > 0 ? Math.round((totalSales / totalOrders) * 100) / 100 : 0;

    return {
      totalSales,
      totalOrders,
      completedOrders,
      pendingOrders,
      preparingOrders,
      averageOrderValue,
    };
  }, [orders]);

  // Top 5 Best-Selling Menu Items
  const topSellers = useMemo(() => {
    const salesMap: Record<string, { name: string; quantity: number; revenue: number; category: string }> = {};

    orders.forEach((ord) => {
      ord.items.forEach((item) => {
        if (!salesMap[item.name]) {
          const menuItem = menuItems.find((m) => m.name.toLowerCase() === item.name.toLowerCase());
          salesMap[item.name] = {
            name: item.name,
            quantity: 0,
            revenue: 0,
            category: menuItem ? menuItem.category : 'Entrees',
          };
        }
        salesMap[item.name].quantity += item.quantity;
        salesMap[item.name].revenue += item.totalPrice;
      });
    });

    return Object.values(salesMap)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [orders, menuItems]);

  // Menu items categories
  const menuCategories = useMemo(() => {
    const cats = Array.from(new Set(menuItems.map((m) => m.category))).filter(Boolean);
    return ['all', ...cats];
  }, [menuItems]);

  const filteredMenuItems = useMemo(() => {
    if (menuCategoryFilter === 'all') return menuItems;
    return menuItems.filter(
      (m) => m.category.toLowerCase() === menuCategoryFilter.toLowerCase()
    );
  }, [menuItems, menuCategoryFilter]);

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-ivory-300">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-serif text-2xl font-bold text-charcoal-900 tracking-tight">
              Restaurant Operations
            </h1>
            <Badge variant="gold" className="text-xs uppercase font-serif">
              The Grand Dining Room
            </Badge>
          </div>
          <p className="mt-1 text-xs text-charcoal-500">
            Real-time culinary management, kitchen order dispatch, recipe inventory linkages, and staff POS.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'menu' && (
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
              <span>Add Menu Item</span>
            </Button>
          )}
        </div>
      </div>

      {/* Tabs Navigation */}
      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Tab 1: Dashboard Overview */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* 6 Key Operational Metric Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
            <Card className="p-3.5 bg-white border border-ivory-300 shadow-xs">
              <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider block">
                Today's F&B Sales
              </span>
              <span className="text-xl font-serif font-bold text-charcoal-900 block mt-1">
                {formatCurrency(metrics.totalSales)}
              </span>
              <span className="text-[10px] text-emerald-600 font-medium flex items-center gap-0.5 mt-1">
                <TrendingUp className="w-3 h-3" /> Live Gross
              </span>
            </Card>

            <Card className="p-3.5 bg-white border border-ivory-300 shadow-xs">
              <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider block">
                Total Orders
              </span>
              <span className="text-xl font-serif font-bold text-charcoal-900 block mt-1">
                {metrics.totalOrders}
              </span>
              <span className="text-[10px] text-charcoal-500 mt-1 block">
                All order channels
              </span>
            </Card>

            <Card className="p-3.5 bg-white border border-ivory-300 shadow-xs">
              <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider block">
                Pending Orders
              </span>
              <span className="text-xl font-serif font-bold text-amber-600 block mt-1">
                {metrics.pendingOrders}
              </span>
              <span className="text-[10px] text-amber-700 font-medium mt-1 block">
                Awaiting kitchen
              </span>
            </Card>

            <Card className="p-3.5 bg-white border border-ivory-300 shadow-xs">
              <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider block">
                Preparing Orders
              </span>
              <span className="text-xl font-serif font-bold text-blue-600 block mt-1">
                {metrics.preparingOrders}
              </span>
              <span className="text-[10px] text-blue-700 font-medium mt-1 block">
                On the cook line
              </span>
            </Card>

            <Card className="p-3.5 bg-white border border-ivory-300 shadow-xs">
              <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider block">
                Completed Orders
              </span>
              <span className="text-xl font-serif font-bold text-emerald-600 block mt-1">
                {metrics.completedOrders}
              </span>
              <span className="text-[10px] text-emerald-700 font-medium mt-1 block">
                Delivered / Fulfilled
              </span>
            </Card>

            <Card className="p-3.5 bg-white border border-ivory-300 shadow-xs">
              <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider block">
                Avg Order Value
              </span>
              <span className="text-xl font-serif font-bold text-gold-700 block mt-1">
                {formatCurrency(metrics.averageOrderValue)}
              </span>
              <span className="text-[10px] text-charcoal-500 mt-1 block">
                Per ticket average
              </span>
            </Card>
          </div>

          {/* Top 5 Best Sellers & Recent Order Flow Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Top 5 Bestsellers (5 cols) */}
            <Card className="lg:col-span-5 bg-white border border-ivory-300 shadow-xs">
              <CardHeader className="pb-3 border-b border-ivory-200">
                <CardTitle className="font-serif text-base font-bold text-charcoal-900 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-gold-600" />
                    <span>Top 5 Best-Selling Dishes</span>
                  </div>
                  <span className="text-[11px] font-normal text-charcoal-500">By Revenue</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-3">
                <div className="space-y-3">
                  {topSellers.map((seller, index) => (
                    <div
                      key={seller.name}
                      className="p-3 bg-ivory-50 rounded-lg border border-ivory-200/80 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-full bg-charcoal-900 text-gold-400 font-bold text-xs flex items-center justify-center flex-shrink-0">
                          #{index + 1}
                        </span>
                        <div>
                          <h4 className="font-semibold text-xs text-charcoal-900 leading-tight">
                            {seller.name}
                          </h4>
                          <span className="text-[11px] text-charcoal-500">
                            {seller.quantity} orders • {seller.category}
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="font-serif font-bold text-xs text-gold-700">
                          {formatCurrency(seller.revenue)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Recent Orders Stream (7 cols) */}
            <Card className="lg:col-span-7 bg-white border border-ivory-300 shadow-xs">
              <CardHeader className="pb-3 border-b border-ivory-200">
                <CardTitle className="font-serif text-base font-bold text-charcoal-900 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-gold-600" />
                    <span>Recent Restaurant Orders</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setActiveTab('kds')}
                    className="text-xs text-gold-700 font-medium"
                  >
                    Open Full KDS &rarr;
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-3">
                <div className="space-y-2.5 max-h-[400px] overflow-y-auto pr-1">
                  {orders.slice(0, 6).map((order) => (
                    <div
                      key={order.id}
                      className="p-3 rounded-lg border border-ivory-200 bg-white hover:border-ivory-300 transition-colors flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-charcoal-900">
                            {order.orderReference}
                          </span>
                          <span className="text-charcoal-500">•</span>
                          <span className="font-semibold text-charcoal-800">{order.guestName}</span>
                          <span className="text-[11px] text-charcoal-400">
                            ({order.destination} {order.roomNumber ? `Room ${order.roomNumber}` : ''}{order.tableNumber ? `Table ${order.tableNumber}` : ''})
                          </span>
                        </div>

                        <div className="text-[11px] text-charcoal-500 mt-1">
                          {order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                        </div>
                      </div>

                      <div className="text-right flex flex-col items-end gap-1">
                        <span className="font-serif font-bold text-charcoal-900">
                          {formatCurrency(order.total)}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded uppercase ${
                            order.status === 'delivered'
                              ? 'bg-emerald-100 text-emerald-800'
                              : order.status === 'ready'
                              ? 'bg-gold-100 text-gold-900'
                              : order.status === 'preparing'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {order.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Tab 2: Kitchen Display System (5-stage KDS) */}
      {activeTab === 'kds' && (
        <div className="animate-in fade-in duration-200">
          <KDSKanban department="restaurant" />
        </div>
      )}

      {/* Tab 3: Menu Management & Recipes */}
      {activeTab === 'menu' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Category Filter Pills & Add Button Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-ivory-300 shadow-xs">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider mr-1">
                Filter:
              </span>
              {menuCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setMenuCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium capitalize whitespace-nowrap transition-all ${
                    menuCategoryFilter === cat
                      ? 'bg-charcoal-900 text-gold-400 font-semibold'
                      : 'bg-ivory-100 text-charcoal-600 hover:bg-ivory-200'
                  }`}
                >
                  {cat === 'all' ? 'All Categories' : cat}
                </button>
              ))}
            </div>

            <Button
              variant="gold"
              size="sm"
              onClick={() => {
                setItemToEdit(null);
                setIsMenuModalOpen(true);
              }}
              className="flex items-center gap-1.5 text-xs whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Menu Item</span>
            </Button>
          </div>

          {/* Menu Items Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMenuItems.map((item) => (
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
                      onClick={() => store.toggleMenuItemAvailability(item.id, 'restaurant')}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
                        item.isAvailable
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                          : 'bg-charcoal-200 text-charcoal-700 hover:bg-charcoal-300'
                      }`}
                      title="Click to toggle availability"
                    >
                      {item.isAvailable ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Available
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-3 h-3 text-charcoal-500" /> Deactivated
                        </>
                      )}
                    </button>
                  </div>

                  <h3 className="font-serif font-bold text-sm text-charcoal-900">{item.name}</h3>
                  <p className="text-xs text-charcoal-500 mt-1 line-clamp-2 leading-relaxed">
                    {item.description}
                  </p>

                  {/* Linked Recipe Ingredients preview */}
                  <div className="mt-3 pt-2.5 border-t border-ivory-100">
                    <span className="text-[10px] font-semibold text-charcoal-400 uppercase tracking-wider block mb-1">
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
                      <span className="text-[11px] text-charcoal-400 italic">No recipe linked</span>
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
                      onClick={() => store.deleteMenuItem(item.id, 'restaurant')}
                      className="p-1.5 text-charcoal-400 hover:text-danger-600 hover:bg-danger-50 rounded transition-colors"
                      title="Delete Item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Add / Edit Menu Item Modal */}
          <MenuItemModal
            isOpen={isMenuModalOpen}
            onClose={() => setIsMenuModalOpen(false)}
            department="restaurant"
            itemToEdit={itemToEdit}
          />
        </div>
      )}

      {/* Tab 4: Staff POS Terminal */}
      {activeTab === 'pos' && (
        <div className="animate-in fade-in duration-200">
          <POSTerminal department="restaurant" defaultDestination="table" defaultTable="T-1" />
        </div>
      )}
    </div>
  );
}
