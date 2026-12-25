'use client';

import React, { useState, useMemo } from 'react';
import {
  Package,
  PackagePlus,
  Trash2,
  Sliders,
  History,
  Layers,
  Plus,
  Minus,
  ShieldCheck,
  Search,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import { InventoryTable, RestockModal, WastageModal } from '@/components/inventory';
import { useHotelStore } from '@/store';
import { formatCurrency, formatDateTime } from '@/lib/formatters';
import type { InventoryMovementType } from '@/store/types';

export default function InventoryPage() {
  const store = useHotelStore();
  const inventory = store.inventory;
  const movements = store.inventoryMovements;
  const restaurantMenuItems = store.restaurantMenuItems;
  const loungeMenuItems = store.loungeMenuItems;

  const [activeTab, setActiveTab] = useState<string>('stock');
  const [movementSearch, setMovementSearch] = useState<string>('');
  const [movementTypeFilter, setMovementTypeFilter] = useState<string>('all');

  // Modals state
  const [isRestockOpen, setIsRestockOpen] = useState(false);
  const [isWastageOpen, setIsWastageOpen] = useState(false);
  const [selectedItemIdForModal, setSelectedItemIdForModal] = useState<string | undefined>(undefined);
  const [wastageInitialMode, setWastageInitialMode] = useState<'wastage' | 'adjustment'>('wastage');

  const lowStockItems = useMemo(
    () => inventory.filter((i) => i.currentStock <= i.reorderPoint),
    [inventory]
  );

  const totalValuation = useMemo(
    () => inventory.reduce((sum, item) => sum + item.currentStock * item.unitCost, 0),
    [inventory]
  );

  const navTabs: TabItem[] = [
    { id: 'stock', label: 'Inventory Stock & Reorder', icon: <Package className="w-4 h-4" /> },
    {
      id: 'audit',
      label: 'Movement Audit Trail',
      icon: <History className="w-4 h-4" />,
      count: movements.length,
    },
    { id: 'recipes', label: 'Recipe Deduction Matrix', icon: <Layers className="w-4 h-4" /> },
  ];

  const handleOpenRestock = (itemId: string) => {
    setSelectedItemIdForModal(itemId);
    setIsRestockOpen(true);
  };

  const handleOpenWastage = (itemId: string) => {
    setSelectedItemIdForModal(itemId);
    setWastageInitialMode('wastage');
    setIsWastageOpen(true);
  };

  const filteredMovements = useMemo(() => {
    return movements.filter((mov) => {
      const q = movementSearch.toLowerCase();
      const matchesSearch =
        mov.itemName.toLowerCase().includes(q) ||
        mov.reason.toLowerCase().includes(q) ||
        mov.performedBy.toLowerCase().includes(q) ||
        (mov.referenceId && mov.referenceId.toLowerCase().includes(q));

      const matchesType = movementTypeFilter === 'all' || mov.type === movementTypeFilter;
      return matchesSearch && matchesType;
    });
  }, [movements, movementSearch, movementTypeFilter]);

  const getMovementBadge = (type: InventoryMovementType) => {
    switch (type) {
      case 'restock':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-200">
            <Plus className="w-3 h-3 text-emerald-700" /> Restock
          </span>
        );
      case 'deduction_order':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-800 bg-blue-100 px-2.5 py-0.5 rounded-full border border-blue-200">
            <Minus className="w-3 h-3 text-blue-700" /> Recipe Deduction
          </span>
        );
      case 'wastage':
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-800 bg-rose-100 px-2.5 py-0.5 rounded-full border border-rose-200">
            <Minus className="w-3 h-3 text-rose-700" /> Wastage
          </span>
        );
      case 'adjustment':
      default:
        return (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-200">
            <Sliders className="w-3 h-3 text-amber-700" /> Adjustment
          </span>
        );
    }
  };

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8 font-sans text-[#1E293B]">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-[#E5D8B0]">
        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold-700 block">
            Paramount Place · Stock Operations
          </span>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1E293B] tracking-tight">
              Central Inventory Management
            </h1>
            <Badge variant="gold" size="sm">
              Culinary &amp; Beverage Assets
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#475569] max-w-2xl leading-relaxed">
            Monitor live stock levels, log restocks or wastage, and keep the Admin dashboard synced in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSelectedItemIdForModal(undefined);
              setWastageInitialMode('wastage');
              setIsWastageOpen(true);
            }}
            className="min-h-[42px] px-4 rounded-xl border-[#E5D8B0] bg-white hover:bg-[#FBF5DF] text-[#1E293B] text-xs font-semibold flex items-center gap-2"
          >
            <Trash2 className="w-4 h-4 text-rose-600" />
            <span>Log Wastage / Spoilage</span>
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setSelectedItemIdForModal(undefined);
              setIsRestockOpen(true);
            }}
            className="min-h-[42px] px-4 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-sm"
          >
            <PackagePlus className="w-4 h-4" />
            <span>Restock Inventory</span>
          </Button>
        </div>
      </div>

      {/* 4 Summary Asset KPIs (Matches Admin & Room Staff Spacing & Typography) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <div className="p-5 sm:p-6 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] block">
            Total Inventory SKUs
          </span>
          <p className="text-2xl sm:text-3xl font-bold text-[#1E293B] tracking-tight">
            {inventory.length}
          </p>
          <span className="text-xs text-[#475569] block">
            Restaurant &amp; Lounge catalog
          </span>
        </div>

        <div className="p-5 sm:p-6 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] block">
            Low Stock Alerts
          </span>
          <p className="text-2xl sm:text-3xl font-bold text-amber-700 tracking-tight">
            {lowStockItems.length}
          </p>
          <span className="text-xs text-amber-800 font-medium block">
            At or below reorder level
          </span>
        </div>

        <div className="p-5 sm:p-6 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] block">
            Total Stock Valuation
          </span>
          <p className="text-xl sm:text-2xl font-bold text-[#1E293B] tracking-tight break-words">
            {formatCurrency(totalValuation)}
          </p>
          <span className="text-xs text-[#475569] block">
            Current asset value (NGN)
          </span>
        </div>

        <div className="p-5 sm:p-6 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] block">
            Recorded Movements
          </span>
          <p className="text-2xl sm:text-3xl font-bold text-[#1E293B] tracking-tight">
            {movements.length}
          </p>
          <span className="text-xs text-emerald-700 font-medium block">
            Live audited ledger
          </span>
        </div>
      </div>

      {/* Tabs */}
      <Tabs tabs={navTabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Tab 1: Stock Overview */}
      {activeTab === 'stock' && (
        <div className="space-y-5">
          <InventoryTable
            onOpenRestock={handleOpenRestock}
            onOpenWastage={handleOpenWastage}
          />
        </div>
      )}

      {/* Tab 2: Movement Audit Trail */}
      {activeTab === 'audit' && (
        <div className="space-y-5">
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E5D8B0] shadow-xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gold-700" />
              <input
                type="text"
                value={movementSearch}
                onChange={(e) => setMovementSearch(e.target.value)}
                placeholder="Search by item, staff member, or reason..."
                className="w-full min-h-[42px] pl-10 pr-3.5 py-2 text-sm border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] placeholder:text-[#64748B] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/50"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                Type:
              </span>
              <select
                value={movementTypeFilter}
                onChange={(e) => setMovementTypeFilter(e.target.value)}
                className="min-h-[42px] px-3.5 py-2 text-sm border border-[#E5D8B0] rounded-xl bg-[#FDF8E7] text-[#1E293B] font-medium focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/50"
              >
                <option value="all">All Movement Types</option>
                <option value="restock">Purchases / Restock</option>
                <option value="deduction_order">Recipe Deductions</option>
                <option value="wastage">Wastage / Spoilage</option>
                <option value="adjustment">Manual Adjustments</option>
              </select>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E5D8B0] shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#FBF5DF] border-b border-[#E5D8B0] text-[11px] uppercase tracking-wider text-[#475569] font-semibold">
                    <th className="py-3.5 px-4">Timestamp</th>
                    <th className="py-3.5 px-4">Item Name</th>
                    <th className="py-3.5 px-4">Type</th>
                    <th className="py-3.5 px-4 text-right">Change</th>
                    <th className="py-3.5 px-4 text-right">Balance After</th>
                    <th className="py-3.5 px-4">Reason</th>
                    <th className="py-3.5 px-4 text-right">Staff</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5D8B0]/60">
                  {filteredMovements.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-[#475569]">
                        <History className="w-8 h-8 mx-auto mb-2 opacity-40 text-[#475569]" />
                        <span className="font-semibold text-[#1E293B] block">
                          No inventory movements recorded yet.
                        </span>
                        <p className="text-xs text-[#64748B] mt-1">
                          Movements appear here automatically when items are restocked, adjusted, or written off.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredMovements.map((mov) => {
                      const isPositive = mov.quantityChange > 0;
                      return (
                        <tr key={mov.id} className="hover:bg-[#FDF8E7]/70 transition-colors">
                          <td className="py-3.5 px-4 text-[#475569] font-mono text-xs whitespace-nowrap">
                            {formatDateTime(mov.timestamp)}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-[#1E293B]">
                            {mov.itemName}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {getMovementBadge(mov.type)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-bold">
                            <span className={isPositive ? 'text-emerald-700' : 'text-rose-700'}>
                              {isPositive ? `+${mov.quantityChange}` : mov.quantityChange}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-bold text-[#1E293B]">
                            {mov.balanceAfter}
                          </td>
                          <td className="py-3.5 px-4 text-[#334155] max-w-xs truncate">
                            {mov.reason}
                          </td>
                          <td className="py-3.5 px-4 text-right text-[#475569] font-medium">
                            {mov.performedBy}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Recipe Deduction Matrix */}
      {activeTab === 'recipes' && (
        <div className="space-y-6">
          <div className="bg-[#1E293B] text-[#FDF8E7] p-5 sm:p-6 rounded-2xl border border-[#D4AF37]/40 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <h3 className="font-bold text-base sm:text-lg text-[#E5C158] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#E5C158] shrink-0" />
                <span>Automated Recipe Deduction Engine</span>
              </h3>
              <p className="text-xs sm:text-sm text-[#CBD5E1] max-w-2xl leading-relaxed">
                When a restaurant order reaches <strong className="text-[#E5C158]">Delivered</strong> or a lounge order reaches <strong className="text-[#E5C158]">Served</strong>, stock quantities deduct automatically with duplicate-deduction protection.
              </p>
            </div>
            <Badge variant="gold" size="sm">
              Automated
            </Badge>
          </div>

          {/* Restaurant Recipes */}
          <div className="space-y-4">
            <h3 className="font-bold text-base sm:text-lg text-[#1E293B]">
              Restaurant Menu Recipes ({restaurantMenuItems.length} dishes)
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {restaurantMenuItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-[#E5D8B0] shadow-xs p-5 flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[11px] font-semibold text-gold-800 uppercase tracking-wider bg-[#FBF5DF] px-2.5 py-0.5 rounded-full border border-[#E5D8B0]">
                        {item.category}
                      </span>
                      <span className="font-bold text-sm text-[#1E293B]">
                        {formatCurrency(item.price)}
                      </span>
                    </div>

                    <h4 className="font-bold text-sm sm:text-base text-[#1E293B]">{item.name}</h4>

                    <div className="mt-3 pt-3 border-t border-[#E5D8B0]/60 space-y-2">
                      <span className="text-[11px] font-semibold text-[#475569] uppercase tracking-wider block">
                        Deducted per Portion:
                      </span>
                      {item.recipeIngredients && item.recipeIngredients.length > 0 ? (
                        <div className="space-y-1.5">
                          {item.recipeIngredients.map((ing, idx) => (
                            <div
                              key={idx}
                              className="flex justify-between items-center text-xs bg-[#FDF8E7] border border-[#E5D8B0]/60 px-3 py-1.5 rounded-lg"
                            >
                              <span className="text-[#1E293B] truncate max-w-[180px]">
                                {ing.inventoryItemName}
                              </span>
                              <span className="font-mono font-bold text-[#1E293B]">
                                {ing.quantityRequired} {ing.unit}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-[#64748B] italic">No recipe linked</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Lounge Recipes */}
          <div className="pt-6 border-t border-[#E5D8B0] space-y-4">
            <h3 className="font-bold text-base sm:text-lg text-[#1E293B]">
              Lounge Cocktail &amp; Small Bites Recipes ({loungeMenuItems.length} items)
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {loungeMenuItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-[#E5D8B0] shadow-xs p-5 flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[11px] font-semibold text-gold-800 uppercase tracking-wider bg-[#FBF5DF] px-2.5 py-0.5 rounded-full border border-[#E5D8B0]">
                        {item.category}
                      </span>
                      <span className="font-bold text-sm text-[#1E293B]">
                        {formatCurrency(item.price)}
                      </span>
                    </div>

                    <h4 className="font-bold text-sm sm:text-base text-[#1E293B]">{item.name}</h4>

                    <div className="mt-3 pt-3 border-t border-[#E5D8B0]/60 space-y-2">
                      <span className="text-[11px] font-semibold text-[#475569] uppercase tracking-wider block">
                        Deducted per Portion:
                      </span>
                      {item.recipeIngredients && item.recipeIngredients.length > 0 ? (
                        <div className="space-y-1.5">
                          {item.recipeIngredients.map((ing, idx) => (
                            <div
                              key={idx}
                              className="flex justify-between items-center text-xs bg-[#FDF8E7] border border-[#E5D8B0]/60 px-3 py-1.5 rounded-lg"
                            >
                              <span className="text-[#1E293B] truncate max-w-[180px]">
                                {ing.inventoryItemName}
                              </span>
                              <span className="font-mono font-bold text-[#1E293B]">
                                {ing.quantityRequired} {ing.unit}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-[#64748B] italic">No recipe linked</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <RestockModal
        isOpen={isRestockOpen}
        onClose={() => setIsRestockOpen(false)}
        preselectedItemId={selectedItemIdForModal}
      />

      <WastageModal
        isOpen={isWastageOpen}
        onClose={() => setIsWastageOpen(false)}
        preselectedItemId={selectedItemIdForModal}
        initialMode={wastageInitialMode}
      />
    </div>
  );
}
