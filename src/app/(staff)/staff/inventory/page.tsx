'use client';

import React, { useState, useMemo } from 'react';
import {
  Package,
  PackagePlus,
  Trash2,
  Sliders,
  History,
  AlertTriangle,
  Layers,
  Plus,
  Minus,
  DollarSign,
  Building,
  CheckCircle2,
  ShieldCheck,
  Search,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import { InventoryTable, RestockModal, WastageModal } from '@/components/inventory';
import { useHotelStore } from '@/store';
import { formatCurrency, formatDateTime } from '@/lib/formatters';
import type { InventoryMovement, InventoryMovementType } from '@/store/types';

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
    () =>
      inventory.reduce((sum, item) => sum + item.currentStock * item.unitCost, 0),
    [inventory]
  );

  const navTabs: TabItem[] = [
    { id: 'stock', label: 'Inventory Stock & Reorder', icon: <Package className="w-4 h-4" /> },
    {
      id: 'audit',
      label: 'Real-Time Movement Audit Trail',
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

  const handleOpenAdjustment = (itemId: string) => {
    setSelectedItemIdForModal(itemId);
    setWastageInitialMode('adjustment');
    setIsWastageOpen(true);
  };

  // Filtered movements
  const filteredMovements = useMemo(() => {
    return movements.filter((mov) => {
      const matchesSearch =
        mov.itemName.toLowerCase().includes(movementSearch.toLowerCase()) ||
        mov.reason.toLowerCase().includes(movementSearch.toLowerCase()) ||
        mov.performedBy.toLowerCase().includes(movementSearch.toLowerCase()) ||
        (mov.referenceId && mov.referenceId.toLowerCase().includes(movementSearch.toLowerCase()));

      const matchesType =
        movementTypeFilter === 'all' || mov.type === movementTypeFilter;

      return matchesSearch && matchesType;
    });
  }, [movements, movementSearch, movementTypeFilter]);

  const getMovementBadge = (type: InventoryMovementType) => {
    switch (type) {
      case 'restock':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
            <Plus className="w-3 h-3 text-emerald-600" /> Restock
          </span>
        );
      case 'deduction_order':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-800 bg-blue-100 px-2 py-0.5 rounded border border-blue-300">
            <Minus className="w-3 h-3 text-blue-600" /> Recipe Deduction
          </span>
        );
      case 'wastage':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-danger-800 bg-danger-100 px-2 py-0.5 rounded border border-danger-300">
            <Minus className="w-3 h-3 text-danger-600" /> Wastage
          </span>
        );
      case 'adjustment':
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded border border-amber-300">
            <Sliders className="w-3 h-3 text-amber-600" /> Adjustment
          </span>
        );
    }
  };

  return (
    <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-ivory-300">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-serif text-2xl font-bold text-charcoal-900 tracking-tight">
              Central Inventory Management
            </h1>
            <Badge variant="gold" className="text-xs uppercase font-serif">
              Culinary & Beverage Assets
            </Badge>
          </div>
          <p className="mt-1 text-xs text-charcoal-500">
            Stock monitoring, automated idempotent recipe deductions, purchase orders, spillage logging, and movements audit trail.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSelectedItemIdForModal(undefined);
              setWastageInitialMode('wastage');
              setIsWastageOpen(true);
            }}
            className="flex items-center gap-1.5 text-xs shadow-xs"
          >
            <Trash2 className="w-3.5 h-3.5 text-danger-600" />
            <span>Log Wastage / Spoilage</span>
          </Button>

          <Button
            variant="gold"
            size="sm"
            onClick={() => {
              setSelectedItemIdForModal(undefined);
              setIsRestockOpen(true);
            }}
            className="flex items-center gap-1.5 text-xs shadow-xs"
          >
            <PackagePlus className="w-3.5 h-3.5" />
            <span>Restock Inventory</span>
          </Button>
        </div>
      </div>

      {/* 4 Summary Asset KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <Card className="p-3.5 bg-white border border-ivory-300 shadow-xs">
          <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider block">
            Total Inventory SKUs
          </span>
          <span className="text-xl font-serif font-bold text-charcoal-900 block mt-1">
            {inventory.length}
          </span>
          <span className="text-[10px] text-charcoal-500 mt-1 block">
            Restaurant & Lounge catalog
          </span>
        </Card>

        <Card className="p-3.5 bg-white border border-ivory-300 shadow-xs">
          <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider block">
            Low Stock Alerts
          </span>
          <span className="text-xl font-serif font-bold text-amber-600 block mt-1">
            {lowStockItems.length}
          </span>
          <span className="text-[10px] text-amber-700 font-medium mt-1 block">
            At or below reorder threshold
          </span>
        </Card>

        <Card className="p-3.5 bg-white border border-ivory-300 shadow-xs">
          <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider block">
            Total Stock Valuation
          </span>
          <span className="text-xl font-serif font-bold text-charcoal-900 block mt-1">
            {formatCurrency(totalValuation)}
          </span>
          <span className="text-[10px] text-charcoal-500 mt-1 block">
            Current balance asset value
          </span>
        </Card>

        <Card className="p-3.5 bg-white border border-ivory-300 shadow-xs">
          <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider block">
            Recorded Movements
          </span>
          <span className="text-xl font-serif font-bold text-charcoal-900 block mt-1">
            {movements.length}
          </span>
          <span className="text-[10px] text-emerald-600 font-medium mt-1 block">
            Live audited event ledger
          </span>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs tabs={navTabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Tab 1: Stock Overview */}
      {activeTab === 'stock' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <InventoryTable
            onOpenRestock={handleOpenRestock}
            onOpenWastage={handleOpenWastage}
          />
        </div>
      )}

      {/* Tab 2: Movement Audit Trail */}
      {activeTab === 'audit' && (
        <div className="space-y-4 animate-in fade-in duration-200">
          {/* Movement search and filter */}
          <div className="bg-white p-3.5 rounded-xl border border-ivory-300 shadow-xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-charcoal-400" />
              <input
                type="text"
                value={movementSearch}
                onChange={(e) => setMovementSearch(e.target.value)}
                placeholder="Search audit trail by item, order ref, staff member, or reason..."
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs text-charcoal-500 font-medium">Type:</span>
              <select
                value={movementTypeFilter}
                onChange={(e) => setMovementTypeFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500 bg-white"
              >
                <option value="all">All Movement Types</option>
                <option value="restock">Purchases / Restock</option>
                <option value="deduction_order">Recipe Deductions</option>
                <option value="wastage">Wastage / Spoilage</option>
                <option value="adjustment">Manual Adjustments</option>
              </select>
            </div>
          </div>

          {/* Movements Table Card */}
          <div className="bg-white rounded-xl border border-ivory-300 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-ivory-100/80 border-b border-ivory-200 text-charcoal-600 font-serif font-semibold">
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-3">Item Name</th>
                    <th className="py-3 px-3">Movement Type</th>
                    <th className="py-3 px-3 text-right">Quantity Delta</th>
                    <th className="py-3 px-3 text-right">Balance After</th>
                    <th className="py-3 px-4">Reason / Reference</th>
                    <th className="py-3 px-4 text-right">Staff Performed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ivory-200">
                  {filteredMovements.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-charcoal-400">
                        <History className="w-8 h-8 mx-auto mb-1 opacity-40 text-charcoal-400" />
                        <span className="font-medium">No inventory movements recorded yet.</span>
                        <p className="text-[11px] text-charcoal-400 mt-0.5">
                          Movements will appear here automatically when orders are delivered/served, restocked, or written off.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredMovements.map((mov) => {
                      const isPositive = mov.quantityChange > 0;
                      return (
                        <tr key={mov.id} className="hover:bg-ivory-50/70 transition-colors">
                          <td className="py-3 px-4 text-charcoal-500 font-mono text-[11px] whitespace-nowrap">
                            {formatDateTime(mov.timestamp)}
                          </td>
                          <td className="py-3 px-3 font-semibold text-charcoal-900">
                            {mov.itemName}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            {getMovementBadge(mov.type)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold">
                            <span
                              className={
                                isPositive
                                  ? 'text-emerald-700 font-semibold'
                                  : 'text-charcoal-900'
                              }
                            >
                              {isPositive ? `+${mov.quantityChange}` : mov.quantityChange}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-charcoal-800">
                            {mov.balanceAfter}
                          </td>
                          <td className="py-3 px-4 text-charcoal-600 max-w-xs truncate">
                            {mov.reason}
                          </td>
                          <td className="py-3 px-4 text-right text-charcoal-500 font-medium">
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
        <div className="space-y-5 animate-in fade-in duration-200">
          <div className="bg-navy-950 text-white p-4 rounded-xl border border-gold-500/30 flex items-start justify-between">
            <div>
              <h3 className="font-serif font-bold text-base text-gold-400 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-gold-400" />
                <span>Idempotent Recipe Deduction Engine</span>
              </h3>
              <p className="text-xs text-ivory-300 mt-1 max-w-2xl leading-relaxed">
                When a restaurant order status advances to <span className="text-gold-300 font-semibold">Delivered</span> or a lounge order reaches <span className="text-gold-300 font-semibold">Served</span>, the system executes an automated recipe stock deduction.
                Each order enforces an immutable <span className="font-mono text-emerald-400">isInventoryDeducted</span> guard to mathematically prevent duplicate deductions upon repeated status clicks.
              </p>
            </div>
            <Badge variant="gold" className="text-xs">
              Automated & Idempotent
            </Badge>
          </div>

          {/* Restaurant Recipes */}
          <div>
            <h3 className="font-serif font-bold text-sm text-charcoal-900 mb-3 flex items-center gap-2">
              <span>Restaurant Menu Recipes ({restaurantMenuItems.length} dishes)</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {restaurantMenuItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-xl border border-ivory-300 shadow-xs p-4 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-semibold text-gold-800 uppercase bg-gold-50 px-2 py-0.5 rounded border border-gold-200">
                        {item.category}
                      </span>
                      <span className="font-serif font-bold text-xs text-charcoal-900">
                        ${item.price.toFixed(2)}
                      </span>
                    </div>

                    <h4 className="font-serif font-bold text-xs text-charcoal-900">{item.name}</h4>

                    <div className="mt-3 pt-2 border-t border-ivory-100">
                      <span className="text-[10px] font-semibold text-charcoal-400 uppercase tracking-wider block mb-1">
                        Deducted per Portion:
                      </span>
                      {item.recipeIngredients && item.recipeIngredients.length > 0 ? (
                        <div className="space-y-1">
                          {item.recipeIngredients.map((ing, idx) => (
                            <div
                              key={idx}
                              className="flex justify-between items-center text-xs bg-ivory-50 px-2 py-1 rounded"
                            >
                              <span className="text-charcoal-700 truncate max-w-[170px]">
                                {ing.inventoryItemName}
                              </span>
                              <span className="font-mono font-bold text-charcoal-900">
                                {ing.quantityRequired} {ing.unit}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-charcoal-400 italic">No recipe linked</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Lounge Recipes */}
          <div className="pt-4 border-t border-ivory-200">
            <h3 className="font-serif font-bold text-sm text-charcoal-900 mb-3 flex items-center gap-2">
              <span>Lounge Cocktail & Tapas Recipes ({loungeMenuItems.length} items)</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {loungeMenuItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-xl border border-ivory-300 shadow-xs p-4 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-semibold text-gold-800 uppercase bg-gold-50 px-2 py-0.5 rounded border border-gold-200">
                        {item.category}
                      </span>
                      <span className="font-serif font-bold text-xs text-charcoal-900">
                        ${item.price.toFixed(2)}
                      </span>
                    </div>

                    <h4 className="font-serif font-bold text-xs text-charcoal-900">{item.name}</h4>

                    <div className="mt-3 pt-2 border-t border-ivory-100">
                      <span className="text-[10px] font-semibold text-charcoal-400 uppercase tracking-wider block mb-1">
                        Deducted per Portion:
                      </span>
                      {item.recipeIngredients && item.recipeIngredients.length > 0 ? (
                        <div className="space-y-1">
                          {item.recipeIngredients.map((ing, idx) => (
                            <div
                              key={idx}
                              className="flex justify-between items-center text-xs bg-ivory-50 px-2 py-1 rounded"
                            >
                              <span className="text-charcoal-700 truncate max-w-[170px]">
                                {ing.inventoryItemName}
                              </span>
                              <span className="font-mono font-bold text-charcoal-900">
                                {ing.quantityRequired} {ing.unit}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-charcoal-400 italic">No recipe linked</span>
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
