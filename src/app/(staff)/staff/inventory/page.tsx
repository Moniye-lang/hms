'use client';

import React, { useState, useMemo } from 'react';
import {
  Package,
  PackagePlus,
  Sliders,
  History,
  Plus,
  Minus,
  Search,
  X,
  ShieldCheck,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Tabs, type TabItem } from '@/components/ui/Tabs';
import { InventoryTable, RestockModal, WastageModal } from '@/components/inventory';
import { StaffActivityLogPanel } from '@/components/staff/StaffActivityLogPanel';
import { useHotelStore } from '@/store';
import { formatCurrency, formatDateTime } from '@/lib/formatters';
import type { InventoryCategory, InventoryMovementType } from '@/store/types';

export default function InventoryPage() {
  const store = useHotelStore();
  const inventory = store.inventory;
  const movements = store.inventoryMovements;
  const addInventoryItem = store.addInventoryItem;

  const [activeTab, setActiveTab] = useState<string>('stock');
  const [movementSearch, setMovementSearch] = useState<string>('');
  const [movementTypeFilter, setMovementTypeFilter] = useState<string>('all');

  // Modals state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isRestockOpen, setIsRestockOpen] = useState(false);
  const [isWastageOpen, setIsWastageOpen] = useState(false);
  const [selectedItemIdForModal, setSelectedItemIdForModal] = useState<string | undefined>(undefined);
  const [wastageInitialMode, setWastageInitialMode] = useState<'adjustment' | 'wastage'>('adjustment');

  // New stock item form
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<InventoryCategory>('beverage');
  const [newDepartment, setNewDepartment] = useState<'restaurant' | 'lounge' | 'shared'>('shared');
  const [newQty, setNewQty] = useState('');
  const [newUnit, setNewUnit] = useState('pcs');
  const [newReorder, setNewReorder] = useState('5');
  const [newCost, setNewCost] = useState('');
  const [newSupplier, setNewSupplier] = useState('');

  const lowStockItems = useMemo(
    () => inventory.filter((i) => i.currentStock <= i.reorderPoint),
    [inventory]
  );

  const totalValuation = useMemo(
    () => inventory.reduce((sum, item) => sum + item.currentStock * item.unitCost, 0),
    [inventory]
  );

  const navTabs: TabItem[] = [
    { id: 'stock', label: 'Stock Inventory', icon: <Package className="w-4 h-4" />, count: inventory.length },
    {
      id: 'audit',
      label: 'Movement Audit Trail',
      icon: <History className="w-4 h-4" />,
      count: movements.length,
    },
    {
      id: 'staff_logs',
      label: 'Staff Log History',
      icon: <ShieldCheck className="w-4 h-4" />,
    },
  ];

  const handleOpenRestock = (itemId: string) => {
    setSelectedItemIdForModal(itemId);
    setIsRestockOpen(true);
  };

  const handleOpenWastage = (itemId: string) => {
    setSelectedItemIdForModal(itemId);
    setWastageInitialMode('adjustment');
    setIsWastageOpen(true);
  };

  const handleAddStockItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    addInventoryItem({
      name: newName.trim(),
      category: newCategory,
      department: newDepartment,
      currentStock: Math.max(0, Number(newQty) || 0),
      unit: newUnit.trim() || 'pcs',
      reorderPoint: Math.max(0, Number(newReorder) || 0),
      unitCost: Math.max(0, Number(newCost) || 0),
      supplier: newSupplier.trim() || 'Local Supplier',
    });
    setNewName('');
    setNewQty('');
    setNewCost('');
    setNewSupplier('');
    setIsAddOpen(false);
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
            <Minus className="w-3 h-3 text-blue-700" /> Order Deduction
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
              Live Stock Ledger
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#475569] max-w-2xl leading-relaxed">
            Add real hotel stock items, log daily or weekly stock updates, restocks, or wastage, and sync live counts to the Admin dashboard.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsAddOpen(true)}
            className="min-h-[42px] px-4 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add Stock Item</span>
          </Button>

          {inventory.length > 0 && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedItemIdForModal(undefined);
                  setIsRestockOpen(true);
                }}
                className="min-h-[42px] px-4 rounded-xl border-[#E5D8B0] bg-white hover:bg-[#FBF5DF] text-[#1E293B] text-xs font-semibold flex items-center gap-2"
              >
                <PackagePlus className="w-4 h-4 text-gold-700" />
                <span>Restock</span>
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedItemIdForModal(undefined);
                  setWastageInitialMode('adjustment');
                  setIsWastageOpen(true);
                }}
                className="min-h-[42px] px-4 rounded-xl border-[#E5D8B0] bg-white hover:bg-[#FBF5DF] text-[#1E293B] text-xs font-semibold flex items-center gap-2"
              >
                <Sliders className="w-4 h-4 text-gold-700" />
                <span>Daily / Weekly Update</span>
              </Button>
            </>
          )}
        </div>
      </div>

      {/* 4 Summary Asset KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        <div className="p-5 sm:p-6 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] block">
            Total Stock Items
          </span>
          <p className="text-2xl sm:text-3xl font-bold text-[#1E293B] tracking-tight">
            {inventory.length}
          </p>
          <span className="text-xs text-[#475569] block">Tracked across departments</span>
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
          <span className="text-xs text-[#475569] block">Current asset value (NGN)</span>
        </div>

        <div className="p-5 sm:p-6 rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] space-y-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#475569] block">
            Recorded Movements
          </span>
          <p className="text-2xl sm:text-3xl font-bold text-[#1E293B] tracking-tight">
            {movements.length}
          </p>
          <span className="text-xs text-emerald-700 font-medium block">Live audited ledger</span>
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
                <option value="deduction_order">Order Deductions</option>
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
                          Movements appear here automatically when items are added, restocked, adjusted, or written off.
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

      {/* Tab 3: Staff Activity Log History */}
      {activeTab === 'staff_logs' && (
        <StaffActivityLogPanel
          scope="stock_staff"
          title="Stock Staff Log History"
          subtitle="Live database record of portal sign-ins/outs, added stock items, restocks, wastage logs, count adjustments, and reports submitted to Admin."
          compactHeader
        />
      )}

      {/* Add Stock Item Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 bg-[#1E293B]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E5D8B0] shadow-xl max-w-lg w-full overflow-hidden">
            <div className="bg-[#1E293B] text-[#FDF8E7] px-6 py-4 flex items-center justify-between">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white">Add New Stock Item</h2>
                <p className="text-xs text-[#CBD5E1]">
                  Saved live to inventory and synced to Admin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddStockItem} className="p-6 space-y-4 text-sm">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold uppercase tracking-wider text-[#475569] block">
                  Item Name *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Bottled Water (75cl Pack), Rice (50kg), Towels"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#475569] block">
                    Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as InventoryCategory)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B]"
                  >
                    <option value="beverage">Beverage</option>
                    <option value="spirit">Spirit</option>
                    <option value="wine">Wine</option>
                    <option value="produce">Produce</option>
                    <option value="meat">Meat / Protein</option>
                    <option value="dairy">Dairy</option>
                    <option value="dry_goods">Dry Goods</option>
                    <option value="amenity">Room Amenity</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#475569] block">
                    Department
                  </label>
                  <select
                    value={newDepartment}
                    onChange={(e) =>
                      setNewDepartment(e.target.value as 'restaurant' | 'lounge' | 'shared')
                    }
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B]"
                  >
                    <option value="shared">Shared / Hotel</option>
                    <option value="restaurant">Restaurant</option>
                    <option value="lounge">Lounge</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#475569] block">
                    Opening Qty *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={newQty}
                    onChange={(e) => setNewQty(e.target.value)}
                    placeholder="e.g. 20"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#475569] block">
                    Unit *
                  </label>
                  <input
                    type="text"
                    required
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    placeholder="packs / kg / pcs"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#475569] block">
                    Reorder At
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={newReorder}
                    onChange={(e) => setNewReorder(e.target.value)}
                    placeholder="5"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#475569] block">
                    Unit Cost (₦)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={newCost}
                    onChange={(e) => setNewCost(e.target.value)}
                    placeholder="e.g. 2500"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#475569] block">
                    Supplier
                  </label>
                  <input
                    type="text"
                    value={newSupplier}
                    onChange={(e) => setNewSupplier(e.target.value)}
                    placeholder="e.g. Bodija Market / Direct"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E5D8B0]">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-[#E5D8B0] text-xs font-semibold text-[#1E293B] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  Save Stock Item
                </button>
              </div>
            </form>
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
