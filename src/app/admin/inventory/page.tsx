'use client';

import React, { useEffect, useState } from 'react';
import { useHotelStore } from '@/store';
import { formatCurrency, formatDateTime } from '@/lib/formatters';
import { triggerHotelStatePull } from '@/components/layout/HotelStateSync';
import { AlertTriangle, History, RefreshCw } from 'lucide-react';

export default function AdminInventoryPage() {
  const inventory = useHotelStore((s) => s.inventory);
  const inventoryMovements = useHotelStore((s) => s.inventoryMovements);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    triggerHotelStatePull();
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/hotel-state', { cache: 'no-store' });
      if (res.ok) {
        const payload = await res.json();
        if (payload?.data) {
          useHotelStore.setState({
            ...(Array.isArray(payload.data.inventory) ? { inventory: payload.data.inventory } : {}),
            ...(Array.isArray(payload.data.inventoryMovements)
              ? { inventoryMovements: payload.data.inventoryMovements }
              : {}),
          });
        }
      }
      triggerHotelStatePull();
    } catch {
      // ignore transient network errors
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-700 block">
            Live Stock Monitor
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1E293B]">Stock &amp; Inventory</h1>
          <p className="text-xs sm:text-sm text-[#334155] font-light">
            Real-time stock levels updated by the Stock Staff portal.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] text-xs font-semibold transition-colors cursor-pointer self-start sm:self-auto disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>{refreshing ? 'Syncing...' : 'Refresh'}</span>
        </button>
      </div>

      <div className="rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] p-4 sm:p-6">
        {/* Mobile Stock Cards */}
        <div className="md:hidden space-y-3">
          {inventory.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#FDF8E7] border border-dashed border-[#E5D8B0] text-center text-xs text-[#475569]">
              No stock items recorded yet. Add real inventory in the Stock Staff Portal.
            </div>
          ) : (
            inventory.map((item) => {
            const isLow = item.currentStock <= (item.reorderPoint ?? 5);
            return (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] space-y-2 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-[#1E293B]">{item.name}</p>
                    <p className="text-[11px] capitalize text-[#475569]">{item.department}</p>
                  </div>
                  {isLow ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold shrink-0">
                      <AlertTriangle className="w-3 h-3" /> Low Stock
                    </span>
                  ) : (
                    <span className="inline-flex px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-semibold shrink-0">
                      Healthy
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-[#E5D8B0]/60">
                  <span className="font-mono font-bold text-[#1E293B]">
                    {item.currentStock} {item.unit}
                  </span>
                  <span className="text-[#475569]">
                    {formatCurrency((item as any).unitCost ?? (item as any).purchaseCost ?? 0)} / unit
                  </span>
                </div>
              </div>
            );
          })
          )}
        </div>

        {/* Desktop Stock Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5D8B0] text-[#334155]">
                <th className="py-2.5 pr-4 font-semibold">Item</th>
                <th className="py-2.5 pr-4 font-semibold">Department</th>
                <th className="py-2.5 pr-4 font-semibold">Current Stock</th>
                <th className="py-2.5 pr-4 font-semibold">Unit Cost</th>
                <th className="py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5D8B0]/60">
              {inventory.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-[#475569]">
                    No stock items recorded yet. Add real inventory in the Stock Staff Portal.
                  </td>
                </tr>
              ) : (
                inventory.map((item) => {
                const isLow = item.currentStock <= (item.reorderPoint ?? 5);
                return (
                  <tr key={item.id}>
                    <td className="py-3 pr-4 font-semibold text-[#1E293B]">{item.name}</td>
                    <td className="py-3 pr-4 capitalize text-[#1E293B]">{item.department}</td>
                    <td className="py-3 pr-4 font-mono font-semibold text-[#1E293B]">
                      {item.currentStock} {item.unit}
                    </td>
                    <td className="py-3 pr-4 text-[#1E293B]">
                      {formatCurrency((item as any).unitCost ?? (item as any).purchaseCost ?? 0)}
                    </td>
                    <td className="py-3">
                      {isLow ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-semibold">
                          <AlertTriangle className="w-3 h-3" /> Low Stock
                        </span>
                      ) : (
                        <span className="inline-flex px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                          Healthy
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
              )}
            </tbody>
          </table>
        </div>
      </div>
      {/* Recent Stock Movements Logged by Stock Staff */}
      <div className="rounded-2xl bg-[#FBF5DF] border border-[#E5D8B0] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-gold-700" />
            <h2 className="text-base sm:text-lg font-bold text-[#1E293B]">
              Recent Stock Movements ({inventoryMovements.length})
            </h2>
          </div>
        </div>

        {inventoryMovements.length === 0 ? (
          <p className="text-xs text-[#475569]">
            No restocks, wastage, or stock adjustments have been logged yet. Entries saved in Stock Report Staff will appear here automatically.
          </p>
        ) : (
          <div className="space-y-2.5">
            {inventoryMovements.slice(0, 12).map((mov) => (
              <div
                key={mov.id}
                className="p-3.5 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-[#1E293B]">{mov.itemName}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#FBF5DF] border border-[#E5D8B0] text-[10px] font-semibold uppercase text-[#334155]">
                      {mov.type.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#475569]">
                    {mov.reason} &middot; By {mov.performedBy}
                  </p>
                </div>
                <div className="sm:text-right shrink-0">
                  <span
                    className={`font-mono font-bold ${
                      mov.quantityChange >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {mov.quantityChange >= 0 ? `+${mov.quantityChange}` : mov.quantityChange}
                  </span>
                  <span className="block text-[10px] text-[#64748B]">
                    {formatDateTime(mov.timestamp)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
