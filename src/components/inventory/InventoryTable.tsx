'use client';

import React, { useState, useMemo } from 'react';
import {
  Search,
  Filter,
  AlertTriangle,
  PackagePlus,
  Trash2,
  Sliders,
  AlertCircle,
  Building,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useHotelStore } from '@/store';
import { formatCurrency } from '@/lib/formatters';
import type { InventoryItem, InventoryCategory } from '@/store/types';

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

  // Extract unique categories
  const categories = useMemo(() => {
    const cats = Array.from(new Set(inventory.map((i) => i.category))).filter(Boolean);
    return ['all', ...cats];
  }, [inventory]);

  // Filtered inventory items
  const filteredInventory = useMemo(() => {
    return inventory.filter((item) => {
      // Search
      const matchesSearch =
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.supplier.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.id.toLowerCase().includes(searchQuery.toLowerCase());

      // Department
      const matchesDepartment =
        departmentFilter === 'all' || item.department === departmentFilter;

      // Category
      const matchesCategory =
        categoryFilter === 'all' || item.category === categoryFilter;

      // Low stock
      const isLowStock = item.currentStock <= item.reorderPoint;
      const matchesLowStock = !showLowStockOnly || isLowStock;

      return matchesSearch && matchesDepartment && matchesCategory && matchesLowStock;
    });
  }, [inventory, searchQuery, departmentFilter, categoryFilter, showLowStockOnly]);

  const lowStockCount = inventory.filter((i) => i.currentStock <= i.reorderPoint).length;

  return (
    <div className="flex flex-col space-y-4">
      {/* Top Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-ivory-300 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          {/* Search bar */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-charcoal-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by ingredient name, supplier, or SKU ID..."
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500"
            />
          </div>

          {/* Department Tabs */}
          <div className="flex items-center gap-1 p-1 bg-ivory-200 rounded-lg text-xs self-start md:self-auto">
            {(['all', 'restaurant', 'lounge', 'shared'] as const).map((dept) => (
              <button
                key={dept}
                type="button"
                onClick={() => setDepartmentFilter(dept)}
                className={`px-3 py-1 rounded capitalize font-medium transition-all ${
                  departmentFilter === dept
                    ? 'bg-white text-charcoal-900 shadow-xs font-semibold'
                    : 'text-charcoal-600 hover:text-charcoal-900'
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
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
              showLowStockOnly
                ? 'bg-amber-100 text-amber-900 border-amber-300 shadow-xs'
                : 'bg-white text-charcoal-700 border-ivory-300 hover:border-amber-400'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            <span>Low Stock Alert ({lowStockCount})</span>
          </button>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-ivory-200 text-xs">
          <span className="text-[11px] font-semibold text-charcoal-400 uppercase tracking-wider mr-1">
            Category:
          </span>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium capitalize whitespace-nowrap transition-all ${
                categoryFilter === cat
                  ? 'bg-charcoal-900 text-gold-400 font-semibold'
                  : 'bg-ivory-100 text-charcoal-600 hover:bg-ivory-200'
              }`}
            >
              {cat.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Inventory Table Card */}
      <div className="bg-white rounded-xl border border-ivory-300 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-ivory-100/80 border-b border-ivory-200 text-charcoal-600 font-serif font-semibold">
                <th className="py-3 px-4">Item Name / SKU</th>
                <th className="py-3 px-3">Category</th>
                <th className="py-3 px-3">Dept</th>
                <th className="py-3 px-3 text-right">Current Stock</th>
                <th className="py-3 px-3 text-right">Reorder Pt</th>
                <th className="py-3 px-3 text-right">Unit Cost</th>
                <th className="py-3 px-3 text-right">Valuation</th>
                <th className="py-3 px-4">Supplier</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200">
              {filteredInventory.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center py-10 text-charcoal-400">
                    <AlertCircle className="w-6 h-6 mx-auto mb-1 opacity-50" />
                    <span>No inventory items match the specified filters.</span>
                  </td>
                </tr>
              ) : (
                filteredInventory.map((item) => {
                  const isCritical = item.currentStock <= item.reorderPoint / 2 || item.currentStock === 0;
                  const isLow = item.currentStock <= item.reorderPoint;
                  const totalValuation = Math.round(item.currentStock * item.unitCost * 100) / 100;

                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-ivory-50/70 transition-colors ${
                        isCritical ? 'bg-danger-50/20' : isLow ? 'bg-amber-50/20' : ''
                      }`}
                    >
                      {/* Name & SKU */}
                      <td className="py-3 px-4">
                        <div className="font-semibold text-charcoal-900 leading-tight">
                          {item.name}
                        </div>
                        <div className="text-[10px] text-charcoal-400 font-mono mt-0.5">
                          {item.id}
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-3 px-3 capitalize">
                        <span className="bg-ivory-200/80 text-charcoal-700 px-2 py-0.5 rounded text-[11px] font-medium">
                          {item.category.replace(/_/g, ' ')}
                        </span>
                      </td>

                      {/* Dept */}
                      <td className="py-3 px-3 capitalize text-charcoal-600 font-medium">
                        {item.department}
                      </td>

                      {/* Stock Level */}
                      <td className="py-3 px-3 text-right font-bold text-charcoal-900 font-mono">
                        {item.currentStock} {item.unit}
                      </td>

                      {/* Reorder Point */}
                      <td className="py-3 px-3 text-right text-charcoal-500 font-mono">
                        {item.reorderPoint} {item.unit}
                      </td>

                      {/* Unit Cost */}
                      <td className="py-3 px-3 text-right text-charcoal-700">
                        {formatCurrency(item.unitCost)}
                      </td>

                      {/* Total Valuation */}
                      <td className="py-3 px-3 text-right font-serif font-semibold text-charcoal-900">
                        {formatCurrency(totalValuation)}
                      </td>

                      {/* Supplier */}
                      <td className="py-3 px-4 text-charcoal-600 truncate max-w-[150px]">
                        {item.supplier}
                      </td>

                      {/* Status Badge */}
                      <td className="py-3 px-3 text-center">
                        {isCritical ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-danger-800 bg-danger-100 border border-danger-300 px-2 py-0.5 rounded-full">
                            Critical Low
                          </span>
                        ) : isLow ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full">
                            Low Stock
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-800 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-full">
                            Adequate
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenRestock(item.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-gold-50 hover:bg-gold-100 text-gold-900 border border-gold-300 text-[11px] font-semibold transition-all"
                            title="Restock Item"
                          >
                            <PackagePlus className="w-3 h-3 text-gold-700" />
                            <span>Restock</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenWastage(item.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-ivory-100 hover:bg-ivory-200 text-charcoal-700 border border-ivory-300 text-[11px] font-medium transition-all"
                            title="Log Wastage or Adjust Count"
                          >
                            <Sliders className="w-3 h-3 text-charcoal-500" />
                            <span>Adjust</span>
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
