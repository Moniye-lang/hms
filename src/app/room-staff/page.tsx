'use client';

import ReceptionPage from '@/app/(staff)/staff/reception/page';
import { StaffReportPanel } from '@/components/staff/StaffReportPanel';
import { RoomReservationAlert } from '@/components/staff/RoomReservationAlert';

export default function RoomStaffPage() {
  return (
    <div className="flex flex-col flex-1">
      <RoomReservationAlert />
      <StaffReportPanel department="room_management" />
      <ReceptionPage />
    </div>
  );
}
