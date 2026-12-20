'use client';

import ReceptionPage from '@/app/(staff)/staff/reception/page';
import { StaffReportPanel } from '@/components/staff/StaffReportPanel';

export default function RoomStaffPage() {
  return (
    <div className="flex flex-col flex-1">
      <StaffReportPanel department="room_management" />
      <ReceptionPage />
    </div>
  );
}
