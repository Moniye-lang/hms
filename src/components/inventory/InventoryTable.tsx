'use client';

import React, { useState, useMemo } from 'react';
import {
  Search,
  AlertTriangle,
  PackagePlus,
  Sliders,
  AlertCircle,
} from 'lucide-react';
import { useHotelStore } from '@/store';
import { formatCurrency } from '@/lib/formatters';

export interface InventoryTableProps {
  onOpenRestock: (itemId: string) => void;
  onOpenWastage: (itemId: string) => void;
}

export const InventoryTable: React.FC<InventoryTableProps> = ({
  onOpenRestock,
  onOpenWastage,
}) => {
  const inventory = useHotelStore((state) => state.inventory);

  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<'all' | 'restaurant' | 'lounge' | 'shared'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(inventory.map((i) => i.category))).filter(Boolean);
    return ['all', ...cats];
  }, [inventory]);

  const filteredInventory = useMemo(() => {
    return inventory.filter((item) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        item.name.toLowerCase().includes(q) ||
        item.supplier.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q);

      const matchesDepartment =
        departmentFilter === 'all' || item.department === departmentFilter;

      const matchesCategory =
        categoryFilter === 'all' || item.category === categoryFilter;

      const isLowStock = item.currentStock <= item.reorderPoint;
      const matchesLowStock = !showLowStockOnly || isLowStock;

      return matchesSearch && matchesDepartment && matchesCategory && matchesLowStock;
    });
  }, [inventory, searchQuery, departmentFilter, categoryFilter, showLowStockOnly]);

  const lowStockCount = inventory.filter((i) => i.currentStock <= i.reorderPoint).length;

  return (
    <div className="flex flex-col space-y-5 font-sans">
      {/* Top Filter and Search Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E5D8B0] shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          {/* Search bar */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gold-700" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by item name, supplier, or SKU..."
              className="w-full min-h-[42px] pl-10 pr-3.5 py-2 text-sm border border-[#E5D8B0] bg-[#FDF8E7] text-[#1E293B] placeholder:text-[#64748B] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/50"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Department Tabs */}
            <div className="flex items-center gap-1 p-1 bg-[#FBF5DF] border border-[#E5D8B0] rounded-xl text-xs">
              {(['all', 'restaurant', 'lounge', 'shared'] as const).map((dept) => (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setDepartmentFilter(dept)}
                  className={`min-h-[34px] px-3 py-1 rounded-lg capitalize font-semibold transition-all cursor-pointer ${
                    departmentFilter === dept
                      ? 'bg-[#1E293B] text-[#E5C158] shadow-xs'
                      : 'text-[#334155] hover:text-[#1E293B]'
                  }`}
                >
                  {dept}
                </button>
              ))}
            </div>

            {/* Low Stock Toggle button */}
            <button
              type="button"
              onClick={() => setShowLowStockOnly(!showLowStockOnly)}
              className={`min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border cursor-pointer ${
                showLowStockOnly
                  ? 'bg-amber-100 text-amber-900 border-amber-300 shadow-xs'
                  : 'bg-[#FDF8E7] text-[#1E293B] border-[#E5D8B0] hover:border-amber-400'
              }`}
            >
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>Low Stock ({lowStockCount})</span>
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-3 border-t border-[#E5D8B0]/70">
          <span className="text-[11px] font-semibold text-[#475569] uppercase tracking-wider mr-1 shrink-0">
            Category:
          </span>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`min-h-[34px] px-3.5 py-1 rounded-full text-xs font-semibold capitalize whitespace-nowrap transition-all cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-[#1E293B] text-[#E5C158] border border-[#D4AF37]/50'
                  : 'bg-[#FBF5DF] text-[#334155] border border-[#E5D8B0] hover:text-[#1E293B]'
              }`}
            >
              {cat.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Mobile-First Card View */}
      <div className="md:hidden space-y-3">
        {filteredInventory.length === 0 ? (
          <div className="bg-white p-8 rounded-2xl border border-[#E5D8B0] text-center text-sm text-[#475569]">
            <AlertCircle className="w-6 h-6 mx-auto mb-2 opacity-50" />
            <span>
              {inventory.length === 0
                ? 'No stock items recorded yet. Click "Add Stock Item" above to start.'
                : 'No inventory items match the selected filters.'}
            </span>
          </div>
        ) : (
          filteredInventory.map((item) => {
            const isCritical =
              item.currentStock <= item.reorderPoint / 2 || item.currentStock === 0;
            const isLow = item.currentStock <= item.reorderPoint;
            const totalValuation = Math.round(item.currentStock * item.unitCost * 100) / 100;

            return (
              <div
                key={item.id}
                className="bg-white p-4 rounded-2xl border border-[#E5D8B0] shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-[#1E293B] leading-snug">
                      {item.name}
                    </h3>
                    <span className="text-xs text-[#64748B] capitalize">
                      {item.category.replace(/_/g, ' ')} &middot; {item.department}
                    </span>
                  </div>
                  {isCritical ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200 shrink-0">
                      Critical Low
                    </span>
                  ) : isLow ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200 shrink-0">
                      Low Stock
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0">
                      Adequate
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0]/70 text-xs">
                  <div>
                    <span className="text-[#64748B] block">In Stock</span>
                    <strong className="font-mono text-[#1E293B]">
                      {item.currentStock} {item.unit}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#64748B] block">Reorder At</span>
                    <strong className="font-mono text-[#475569]">
                      {item.reorderPoint} {item.unit}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#64748B] block">Value</span>
                    <strong className="text-[#1E293B]">{formatCurrency(totalValuation)}</strong>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenRestock(item.id)}
                    className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#1E293B] text-[#E5C158] text-xs font-bold cursor-pointer"
                  >
                    <PackagePlus className="w-3.5 h-3.5" />
                    <span>Restock</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenWastage(item.id)}
                    className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#FBF5DF] border border-[#E5D8B0] text-[#1E293B] text-xs font-semibold cursor-pointer"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Update</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table Card */}
      <div className="hidden md:block bg-white rounded-2xl border border-[#E5D8B0] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#FBF5DF] border-b border-[#E5D8B0] text-[11px] uppercase tracking-wider text-[#475569] font-semibold">
                <th className="py-3.5 px-4">Item Name / SKU</th>
                <th className="py-3.5 px-3">Category</th>
                <th className="py-3.5 px-3">Dept</th>
                <th className="py-3.5 px-3 text-right">Current Stock</th>
                <th className="py-3.5 px-3 text-right">Reorder Pt</th>
                <th className="py-3.5 px-3 text-right">Unit Cost</th>
                <th className="py-3.5 px-3 text-right">Valuation</th>
                <th className="py-3.5 px-4">Supplier</th>
                <th className="py-3.5 px-3 text-center">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5D8B0]/60">
              {filteredInventory.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center py-12 text-[#475569]">
                    <AlertCircle className="w-6 h-6 mx-auto mb-2 opacity-50" />
                    <span>
                      {inventory.length === 0
                        ? 'No stock items recorded yet. Click "Add Stock Item" above to add your real inventory.'
                        : 'No inventory items match the selected filters.'}
                    </span>
                  </td>
                </tr>
              ) : (
                filteredInventory.map((item) => {
                  const isCritical =
                    item.currentStock <= item.reorderPoint / 2 || item.currentStock === 0;
                  const isLow = item.currentStock <= item.reorderPoint;
                  const totalValuation = Math.round(item.currentStock * item.unitCost * 100) / 100;

                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-[#FDF8E7]/70 transition-colors ${
                        isCritical ? 'bg-rose-50/30' : isLow ? 'bg-amber-50/30' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#1E293B] leading-snug">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-[#64748B] font-mono mt-0.5">
                          {item.id}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 capitalize">
                        <span className="bg-[#FBF5DF] border border-[#E5D8B0] text-[#1E293B] px-2.5 py-0.5 rounded-full text-xs font-medium">
                          {item.category.replace(/_/g, ' ')}
                        </span>
                      </td>

                      <td className="py-3.5 px-3 capitalize text-[#334155] font-medium">
                        {item.department}
                      </td>

                      <td className="py-3.5 px-3 text-right font-bold text-[#1E293B] font-mono">
                        {item.currentStock} {item.unit}
                      </td>

                      <td className="py-3.5 px-3 text-right text-[#475569] font-mono">
                        {item.reorderPoint} {item.unit}
                      </td>

                      <td className="py-3.5 px-3 text-right text-[#1E293B]">
                        {formatCurrency(item.unitCost)}
                      </td>

                      <td className="py-3.5 px-3 text-right font-bold text-[#1E293B]">
                        {formatCurrency(totalValuation)}
                      </td>

                      <td className="py-3.5 px-4 text-[#334155] truncate max-w-[160px]">
                        {item.supplier}
                      </td>

                      <td className="py-3.5 px-3 text-center">
                        {isCritical ? (
                          <span className="inline-flex items-center text-[11px] font-bold text-rose-800 bg-rose-100 border border-rose-200 px-2.5 py-0.5 rounded-full">
                            Critical Low
                          </span>
                        ) : isLow ? (
                          <span className="inline-flex items-center text-[11px] font-bold text-amber-800 bg-amber-100 border border-amber-200 px-2.5 py-0.5 rounded-full">
                            Low Stock
                          </span>
                        ) : (
                          <span className="inline-flex items-center text-[11px] font-semibold text-emerald-800 bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                            Adequate
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenRestock(item.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] text-xs font-bold transition-colors cursor-pointer"
                            title="Restock Item"
                          >
                            <PackagePlus className="w-3.5 h-3.5" />
                            <span>Restock</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenWastage(item.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FBF5DF] hover:bg-[#E5D8B0]/50 text-[#1E293B] border border-[#E5D8B0] text-xs font-semibold transition-colors cursor-pointer"
                            title="Daily / Weekly Stock Update or Wastage"
                          >
                            <Sliders className="w-3.5 h-3.5 text-[#475569]" />
                            <span>Update</span>
                          </button>
                        </div>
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
  );
};
