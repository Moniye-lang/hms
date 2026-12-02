'use client';

import React, { useState, useMemo } from 'react';
import { useHotelStore } from '@/store';
import {
  TrendingUp,
  DollarSign,
  Building2,
  UtensilsCrossed,
  Wine,
  CreditCard,
  Calendar,
  Filter,
  Download,
  Percent,
  BedDouble,
  Receipt,
  Users,
  AlertCircle,
  CheckCircle2,
  Clock,
  Sparkles,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/Table';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  getRoleLabel,
} from '@/lib/formatters';
import {
  calculateFolioSummary,
  aggregateDepartmentRevenue,
  calculateADR,
  calculateRevPAR,
  calculateOccupancyRate,
  roundToCents,
} from '@/lib/ledgerCalculations';
import type { PaymentMethod, GuestFolio, Stay } from '@/store/types';

type DateFilter = 'today' | '7d' | '30d' | 'all';
type DepartmentFilter = 'all' | 'accommodation' | 'restaurant' | 'lounge';

export default function ReportsPage() {
  const store = useHotelStore();
  const folios = store.folios;
  const rooms = store.rooms;
  const activeStays = store.activeStays;
  const restaurantOrders = store.restaurantOrders;
  const loungeOrders = store.loungeOrders;
  const currentRole = useHotelStore((state) => state.currentRole);
  const currentUser = useHotelStore((state) => state.currentUser);

  // Filters
  const [dateRange, setDateRange] = useState<DateFilter>('all');
  const [departmentFilter, setDepartmentFilter] = useState<DepartmentFilter>('all');
  const [reportExportSuccess, setReportExportSuccess] = useState(false);

  // Filter transactions based on dateRange and department
  const filteredTransactions = useMemo(() => {
    const allTx: {
      id: string;
      stayId: string;
      department: string;
      amount: number;
      type: string;
      paymentMethod?: PaymentMethod;
      timestamp: string;
      description: string;
    }[] = [];

    const now = new Date();
    const cutoffDate = new Date();
    if (dateRange === 'today') {
      cutoffDate.setHours(0, 0, 0, 0);
    } else if (dateRange === '7d') {
      cutoffDate.setDate(now.getDate() - 7);
    } else if (dateRange === '30d') {
      cutoffDate.setDate(now.getDate() - 30);
    }

    Object.values(folios).forEach((folio) => {
      folio.transactions.forEach((tx) => {
        // Date filter
        if (dateRange !== 'all') {
          const txDate = new Date(tx.timestamp);
          if (txDate < cutoffDate) return;
        }

        // Department filter
        if (departmentFilter !== 'all' && tx.department !== departmentFilter) {
          return;
        }

        allTx.push({
          id: tx.id,
          stayId: tx.stayId,
          department: tx.department,
          amount: tx.amount,
          type: tx.transactionType,
          paymentMethod: tx.paymentMethod,
          timestamp: tx.timestamp,
          description: tx.description,
        });
      });
    });

    return allTx;
  }, [folios, dateRange, departmentFilter]);

  // Overall Financial Metrics computed dynamically
  const financialTotals = useMemo(() => {
    let accommodation = 0;
    let restaurant = 0;
    let lounge = 0;
    let taxes = 0;
    let discounts = 0;
    let payments = 0;
    let refunds = 0;
    let adjustments = 0;

    filteredTransactions.forEach((tx) => {
      const amount = Number(tx.amount) || 0;
      const desc = (tx.description || '').toLowerCase();

      switch (tx.type) {
        case 'charge': {
          if (desc.includes('tax') || desc.includes('vat')) {
            taxes += amount;
          } else if (tx.department === 'accommodation') {
            accommodation += amount;
          } else if (tx.department === 'restaurant') {
            restaurant += amount;
          } else if (tx.department === 'lounge') {
            lounge += amount;
          } else {
            accommodation += amount;
          }
          break;
        }
        case 'payment':
          payments += amount;
          break;
        case 'discount':
          discounts += amount;
          break;
        case 'refund':
          refunds += amount;
          break;
        case 'adjustment':
          adjustments += amount;
          break;
        default:
          break;
      }
    });

    const totalCharges = roundToCents(accommodation + restaurant + lounge + taxes + adjustments);
    const netRevenue = roundToCents(totalCharges - discounts - refunds);

    // Calculate overall outstanding balances across all active stays
    let totalOutstanding = 0;
    Object.values(folios).forEach((folio) => {
      const summary = calculateFolioSummary(folio);
      totalOutstanding += summary.outstandingBalance;
    });

    return {
      accommodation: roundToCents(accommodation),
      restaurant: roundToCents(restaurant),
      lounge: roundToCents(lounge),
      taxes: roundToCents(taxes),
      discounts: roundToCents(discounts),
      payments: roundToCents(payments),
      refunds: roundToCents(refunds),
      totalCharges,
      netRevenue,
      totalOutstanding: roundToCents(totalOutstanding),
    };
  }, [filteredTransactions, folios]);

  // Operational KPIs
  const operationalKPIs = useMemo(() => {
    const totalRooms = rooms.length;
    const occupiedRooms = rooms.filter((r) => r.occupancyStatus === 'OCCUPIED').length;
    const reservedRooms = rooms.filter((r) => r.occupancyStatus === 'RESERVED').length;
    const availableRooms = rooms.filter((r) => r.occupancyStatus === 'AVAILABLE').length;

    const occupancyRate = calculateOccupancyRate(occupiedRooms, totalRooms);
    const adr = calculateADR(financialTotals.accommodation, occupiedRooms);
    const revPar = calculateRevPAR(financialTotals.accommodation, totalRooms);

    return {
      totalRooms,
      occupiedRooms,
      reservedRooms,
      availableRooms,
      occupancyRate,
      adr,
      revPar,
    };
  }, [rooms, financialTotals.accommodation]);

  // Payment Methods Breakdown
  const paymentMethodStats = useMemo(() => {
    const stats: Record<PaymentMethod, { count: number; total: number }> = {
      cash: { count: 0, total: 0 },
      credit_card: { count: 0, total: 0 },
      bank_transfer: { count: 0, total: 0 },
      online: { count: 0, total: 0 },
      charged_to_room: { count: 0, total: 0 },
    };

    filteredTransactions.forEach((tx) => {
      if (tx.type === 'payment' && tx.paymentMethod && stats[tx.paymentMethod]) {
        stats[tx.paymentMethod].count += 1;
        stats[tx.paymentMethod].total += tx.amount;
      }
    });

    return stats;
  }, [filteredTransactions]);

  // Best-Selling Items (Aggregated across restaurant & lounge orders)
  const bestSellers = useMemo(() => {
    const itemMap = new Map<
      string,
      { name: string; department: 'restaurant' | 'lounge'; count: number; revenue: number }
    >();

    const allOrders = [...restaurantOrders, ...loungeOrders];

    allOrders.forEach((order) => {
      if (order.status === 'cancelled') return;

      order.items.forEach((item) => {
        const existing = itemMap.get(item.menuItemId) || {
          name: item.name,
          department: order.department,
          count: 0,
          revenue: 0,
        };
        existing.count += item.quantity;
        existing.revenue += item.totalPrice || item.quantity * item.unitPrice;
        itemMap.set(item.menuItemId, existing);
      });
    });

    return Array.from(itemMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);
  }, [restaurantOrders, loungeOrders]);

  // Room Category Distribution
  const categoryOccupancy = useMemo(() => {
    const catMap: Record<string, { total: number; occupied: number }> = {};

    rooms.forEach((room) => {
      if (!catMap[room.category]) {
        catMap[room.category] = { total: 0, occupied: 0 };
      }
      catMap[room.category].total += 1;
      if (room.occupancyStatus === 'OCCUPIED') {
        catMap[room.category].occupied += 1;
      }
    });

    return Object.entries(catMap).map(([category, counts]) => ({
      category,
      total: counts.total,
      occupied: counts.occupied,
      rate: counts.total > 0 ? roundToCents((counts.occupied / counts.total) * 100) : 0,
    }));
  }, [rooms]);

  // Active Stays with Outstanding Folio Balances
  const activeStayFolios = useMemo(() => {
    return activeStays.map((stay) => {
      const folio = folios[stay.id];
      const summary = calculateFolioSummary(folio);
      return {
        stay,
        folio,
        summary,
      };
    });
  }, [activeStays, folios]);

  const handleExportReport = () => {
    setReportExportSuccess(true);
    setTimeout(() => {
      setReportExportSuccess(false);
    }, 3500);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-charcoal-900 flex flex-col">
      {/* Top Banner */}
      <div className="bg-white border-b border-ivory-300 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-[#1A2B4C] text-[#DFB76C] flex items-center justify-center border border-[#DFB76C]/30 shadow-luxury-sm">
                <TrendingUp className="w-6 h-6" />
              </div>
              <div>
                <h1 className="font-serif text-2xl font-bold tracking-tight text-charcoal-900">
                  Reports &amp; Financial Analytics
                </h1>
                <p className="text-xs text-charcoal-600">
                  Authoritative unified ledger intelligence, occupancy metrics, ADR &amp; RevPAR KPIs
                </p>
              </div>
            </div>

            {/* Filter and Export Controls */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {/* Date Filter */}
              <div className="inline-flex rounded-xl border border-ivory-300 bg-white/5 p-1 text-xs">
                {(['all', 'today', '7d', '30d'] as DateFilter[]).map((range) => (
                  <button
                    key={range}
                    type="button"
                    onClick={() => setDateRange(range)}
                    className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer ${
                      dateRange === range
                        ? 'bg-[#1A2B4C] text-[#DFB76C] border border-[#DFB76C]/30 shadow-sm font-semibold'
                        : 'text-charcoal-600 hover:text-charcoal-900'
                    }`}
                  >
                    {range === 'all'
                      ? 'All Time'
                      : range === 'today'
                      ? 'Today'
                      : range === '7d'
                      ? '7 Days'
                      : '30 Days'}
                  </button>
                ))}
              </div>

              {/* Department Filter */}
              <select
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value as DepartmentFilter)}
                className="px-3 py-1.5 text-xs bg-[#18181B] border border-ivory-300 rounded-xl text-charcoal-900 focus:outline-none focus:border-[#DFB76C]/60 cursor-pointer"
              >
                <option value="all">All Departments</option>
                <option value="accommodation">Accommodation</option>
                <option value="restaurant">Restaurant Dining</option>
                <option value="lounge">The Velvet Lounge</option>
              </select>

              <button
                type="button"
                onClick={handleExportReport}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-[#DFB76C]/40 text-[#DFB76C] hover:bg-[#DFB76C]/10 text-xs font-semibold transition-all cursor-pointer shadow-sm"
              >
                <Download className="w-3.5 h-3.5 text-[#DFB76C]" />
                <span>{reportExportSuccess ? 'Report Generated!' : 'Export CSV / PDF'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Dashboard Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full flex-1 space-y-6">
        {/* KPI Cards: Revenue & Operations */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {/* 1. Gross Revenue */}
          <div className="rounded-2xl border border-ivory-300 bg-white p-6 shadow-luxury-sm hover:border-[#DFB76C]/50 transition-all text-charcoal-900">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-600">
                Gross Revenue
              </span>
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center">
                <DollarSign className="w-4 h-4" />
              </div>
            </div>
            <p className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-charcoal-900">
              {formatCurrency(financialTotals.totalCharges)}
            </p>
            <div className="mt-3 flex items-center justify-between text-[11px] text-charcoal-600 border-t border-ivory-300 pt-2.5">
              <span>Net Rev: <strong className="text-[#DFB76C]">{formatCurrency(financialTotals.netRevenue)}</strong></span>
              <span className="text-emerald-400 font-medium">Discounts: {formatCurrency(financialTotals.discounts)}</span>
            </div>
          </div>

          {/* 2. Occupancy Rate */}
          <div className="rounded-2xl border border-ivory-300 bg-white p-6 shadow-luxury-sm hover:border-[#DFB76C]/50 transition-all text-charcoal-900">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-600">
                Occupancy Rate
              </span>
              <div className="w-8 h-8 rounded-xl bg-[#1A2B4C] text-[#DFB76C] border border-[#DFB76C]/20 flex items-center justify-center">
                <Percent className="w-4 h-4" />
              </div>
            </div>
            <p className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-charcoal-900">
              {operationalKPIs.occupancyRate.toFixed(1)}%
            </p>
            <div className="mt-3 flex items-center justify-between text-[11px] text-charcoal-600 border-t border-ivory-300 pt-2.5">
              <span>
                {operationalKPIs.occupiedRooms} / {operationalKPIs.totalRooms} Rooms Occupied
              </span>
              <span className="text-[#DFB76C] font-medium">
                {operationalKPIs.reservedRooms} Reserved
              </span>
            </div>
          </div>

          {/* 3. Average Daily Rate (ADR) */}
          <div className="rounded-2xl border border-ivory-300 bg-white p-6 shadow-luxury-sm hover:border-[#DFB76C]/50 transition-all text-charcoal-900">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-600">
                Average Daily Rate (ADR)
              </span>
              <div className="w-8 h-8 rounded-xl bg-[#DFB76C]/10 text-[#DFB76C] border border-[#DFB76C]/20 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <p className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-charcoal-900">
              {formatCurrency(operationalKPIs.adr)}
            </p>
            <div className="mt-3 flex items-center justify-between text-[11px] text-charcoal-600 border-t border-ivory-300 pt-2.5">
              <span>Room Rev: <strong className="text-[#DFB76C]">{formatCurrency(financialTotals.accommodation)}</strong></span>
              <span className="text-charcoal-600/80">per occupied room</span>
            </div>
          </div>

          {/* 4. Revenue Per Available Room (RevPAR) */}
          <div className="rounded-2xl border border-ivory-300 bg-white p-6 shadow-luxury-sm hover:border-[#DFB76C]/50 transition-all text-charcoal-900">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-600">
                RevPAR
              </span>
              <div className="w-8 h-8 rounded-xl bg-[#DFB76C]/10 text-[#DFB76C] border border-[#DFB76C]/20 flex items-center justify-center">
                <BedDouble className="w-4 h-4" />
              </div>
            </div>
            <p className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-charcoal-900">
              {formatCurrency(operationalKPIs.revPar)}
            </p>
            <div className="mt-3 flex items-center justify-between text-[11px] text-charcoal-600 border-t border-ivory-300 pt-2.5">
              <span>Inventory: {operationalKPIs.totalRooms} rooms</span>
              <span className="text-emerald-400 font-medium">Yield index</span>
            </div>
          </div>
        </div>

        {/* Section: Department Breakdown & Payment Methods Distribution */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Department Revenue Breakdown (2 Columns) */}
          <Card className="lg:col-span-2 border-ivory-300 shadow-sm bg-white">
            <CardHeader className="border-b border-ivory-200 pb-3">
              <CardTitle className="text-sm font-bold text-charcoal-900 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-gold-600" />
                  Departmental Revenue Breakdown
                </span>
                <span className="text-xs font-normal text-charcoal-500">
                  Total: {formatCurrency(financialTotals.totalCharges)}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              {/* Department Bars */}
              {[
                {
                  label: 'Accommodation (Rooms)',
                  amount: financialTotals.accommodation,
                  icon: <Building2 className="w-4 h-4 text-sky-400" />,
                  color: 'bg-gradient-to-r from-[#1A2B4C] to-[#2B4C85]',
                  textColor: 'text-sky-300',
                },
                {
                  label: 'Restaurant Dining',
                  amount: financialTotals.restaurant,
                  icon: <UtensilsCrossed className="w-4 h-4 text-[#DFB76C]" />,
                  color: 'bg-gradient-to-r from-[#D4AF37] to-[#DFB76C]',
                  textColor: 'text-[#DFB76C]',
                },
                {
                  label: 'The Velvet Lounge',
                  amount: financialTotals.lounge,
                  icon: <Wine className="w-4 h-4 text-[#B38F24]" />,
                  color: 'bg-gradient-to-r from-[#9E7D22] to-[#B38F24]',
                  textColor: 'text-[#DFB76C]',
                },
                {
                  label: 'Taxes & Regulatory Fees',
                  amount: financialTotals.taxes,
                  icon: <Receipt className="w-4 h-4 text-charcoal-500" />,
                  color: 'bg-gradient-to-r from-stone-600 to-stone-500',
                  textColor: 'text-charcoal-700',
                },
              ].map((dept) => {
                const total = financialTotals.totalCharges || 1;
                const percentage = Math.min(100, Math.max(0, (dept.amount / total) * 100));

                return (
                  <div key={dept.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className="flex items-center gap-2 text-charcoal-800">
                        {dept.icon}
                        {dept.label}
                      </span>
                      <div className="flex items-center gap-3">
                        <span className={`font-semibold ${dept.textColor}`}>
                          {formatCurrency(dept.amount)}
                        </span>
                        <span className="text-charcoal-600 w-12 text-right">
                          {percentage.toFixed(1)}%
                        </span>
                      </div>
                    </div>
                    {/* Progress Track */}
                    <div className="w-full bg-ivory-200 rounded-full h-2.5 overflow-hidden">
                      <div
                        className={`h-2.5 rounded-full transition-all duration-500 ${dept.color}`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}

              <div className="grid grid-cols-3 gap-3 pt-4 border-t border-ivory-200 text-center">
                <div className="bg-ivory-50 p-2.5 rounded-lg border border-ivory-200">
                  <span className="text-[10px] uppercase font-semibold text-charcoal-500 block">
                    Total Payments
                  </span>
                  <span className="text-sm font-bold text-emerald-700">
                    {formatCurrency(financialTotals.payments)}
                  </span>
                </div>
                <div className="bg-ivory-50 p-2.5 rounded-lg border border-ivory-200">
                  <span className="text-[10px] uppercase font-semibold text-charcoal-500 block">
                    Total Refunds
                  </span>
                  <span className="text-sm font-bold text-rose-700">
                    {formatCurrency(financialTotals.refunds)}
                  </span>
                </div>
                <div className="bg-ivory-50 p-2.5 rounded-lg border border-ivory-200">
                  <span className="text-[10px] uppercase font-semibold text-charcoal-500 block">
                    Open Balance
                  </span>
                  <span className="text-sm font-bold text-amber-700">
                    {formatCurrency(financialTotals.totalOutstanding)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Payment Methods Distribution (1 Column) */}
          <Card className="border-ivory-300 shadow-sm bg-white">
            <CardHeader className="border-b border-ivory-200 pb-3">
              <CardTitle className="text-sm font-bold text-charcoal-900 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-gold-600" />
                  Payment Distribution
                </span>
                <span className="text-xs font-normal text-charcoal-500">
                  {formatCurrency(financialTotals.payments)}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              {[
                { method: 'credit_card', label: 'Credit Card', variant: 'navy' },
                { method: 'cash', label: 'Cash at Desk/POS', variant: 'emerald' },
                { method: 'online', label: 'Guest Online Payment', variant: 'gold' },
                { method: 'bank_transfer', label: 'Bank Wire Transfer', variant: 'sky' },
                { method: 'charged_to_room', label: 'Folio Room Settlement', variant: 'amber' },
              ].map((pm) => {
                const stat = paymentMethodStats[pm.method as PaymentMethod];
                const total = financialTotals.payments || 1;
                const percentage = Math.min(100, Math.max(0, (stat.total / total) * 100));

                return (
                  <div
                    key={pm.method}
                    className="p-2.5 rounded-lg bg-ivory-50 border border-ivory-200 text-xs flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-semibold text-charcoal-800">{pm.label}</p>
                      <p className="text-[11px] text-charcoal-500">{stat.count} transaction{stat.count === 1 ? '' : 's'}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-charcoal-900">{formatCurrency(stat.total)}</p>
                      <p className="text-[10px] text-charcoal-600">{percentage.toFixed(1)}%</p>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>

        {/* Section: Room Tier Occupancy & Best-Selling Menu Items */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Room Categories Performance */}
          <Card className="border-ivory-300 shadow-sm bg-white">
            <CardHeader className="border-b border-ivory-200 pb-3">
              <CardTitle className="text-sm font-bold text-charcoal-900 flex items-center gap-2">
                <BedDouble className="w-4 h-4 text-gold-600" />
                Room Tier Utilization &amp; Occupancy
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              <div className="divide-y divide-ivory-200">
                {categoryOccupancy.map((cat) => (
                  <div key={cat.category} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-charcoal-800">{cat.category}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-charcoal-600">
                          {cat.occupied} of {cat.total} rooms occupied
                        </span>
                        <Badge
                          variant={cat.rate >= 50 ? 'gold' : 'outline'}
                          size="sm"
                        >
                          {cat.rate.toFixed(0)}%
                        </Badge>
                      </div>
                    </div>
                    <div className="w-full bg-ivory-200 rounded-full h-2 overflow-hidden">
                      <div
                        className="h-2 rounded-full bg-gold-500 transition-all duration-300"
                        style={{ width: `${cat.rate}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Best-Selling F&B Items */}
          <Card className="border-ivory-300 shadow-sm bg-white">
            <CardHeader className="border-b border-ivory-200 pb-3">
              <CardTitle className="text-sm font-bold text-charcoal-900 flex items-center gap-2">
                <UtensilsCrossed className="w-4 h-4 text-gold-600" />
                Top-Selling Food &amp; Beverage Items
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              <div className="space-y-2.5">
                {bestSellers.map((item, idx) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-ivory-50 border border-ivory-200 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-5 h-5 rounded-full bg-navy-900 text-gold-400 font-bold flex items-center justify-center text-[10px]">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="font-semibold text-charcoal-900">{item.name}</p>
                        <p className="text-[11px] text-charcoal-500 capitalize">
                          {item.department} &bull; {item.count} sold
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-gold-700">{formatCurrency(item.revenue)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Section: Active Guest Stays & Open Folio Balances */}
        <Card className="border-ivory-300 shadow-sm bg-white">
          <CardHeader className="border-b border-ivory-200 pb-3">
            <CardTitle className="text-sm font-bold text-charcoal-900 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Users className="w-4 h-4 text-gold-600" />
                Active Guest Stays &amp; Consolidated Folio Balances ({activeStayFolios.length})
              </span>
              <span className="text-xs text-amber-700 font-semibold">
                Total Outstanding: {formatCurrency(financialTotals.totalOutstanding)}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-ivory-50/80">
                    <TableHead className="text-xs font-semibold">Room</TableHead>
                    <TableHead className="text-xs font-semibold">Guest</TableHead>
                    <TableHead className="text-xs font-semibold">Stay Dates</TableHead>
                    <TableHead className="text-xs font-semibold text-right">Accommodation</TableHead>
                    <TableHead className="text-xs font-semibold text-right">Dining</TableHead>
                    <TableHead className="text-xs font-semibold text-right">Lounge</TableHead>
                    <TableHead className="text-xs font-semibold text-right">Total Charges</TableHead>
                    <TableHead className="text-xs font-semibold text-right">Payments</TableHead>
                    <TableHead className="text-xs font-semibold text-right">Outstanding</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeStayFolios.map(({ stay, summary }) => (
                    <TableRow key={stay.id} className="hover:bg-ivory-50/60">
                      <TableCell className="text-xs font-bold text-navy-900">
                        Room {stay.roomNumber}
                      </TableCell>
                      <TableCell className="text-xs">
                        <span className="font-medium text-charcoal-900 block">{stay.guestName}</span>
                        <span className="text-[10px] text-charcoal-600">Code: {stay.accessCode}</span>
                      </TableCell>
                      <TableCell className="text-xs text-charcoal-600 whitespace-nowrap">
                        {formatDate(stay.checkInTime)} &rarr; {formatDate(stay.expectedCheckOutDate)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-medium text-charcoal-800">
                        {formatCurrency(summary.accommodationCharges)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-medium text-charcoal-800">
                        {formatCurrency(summary.diningCharges)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-medium text-charcoal-800">
                        {formatCurrency(summary.loungeCharges)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-semibold text-charcoal-900">
                        {formatCurrency(summary.totalCharges)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-medium text-emerald-700">
                        {formatCurrency(summary.totalPayments)}
                      </TableCell>
                      <TableCell className="text-xs text-right font-bold text-amber-700">
                        {formatCurrency(summary.outstandingBalance)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
