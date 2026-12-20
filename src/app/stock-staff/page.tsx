'use client';

import InventoryPage from '@/app/(staff)/staff/inventory/page';
import { StaffReportPanel } from '@/components/staff/StaffReportPanel';

export default function StockStaffPage() {
  return (
    <div className="flex flex-col flex-1">
      <StaffReportPanel department="stock_report" />
      <InventoryPage />
    </div>
  );
}
