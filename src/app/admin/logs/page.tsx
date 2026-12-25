'use client';

import React from 'react';
import { StaffActivityLogPanel } from '@/components/staff/StaffActivityLogPanel';

export default function AdminLogsPage() {
  return (
    <StaffActivityLogPanel
      scope="all"
      title="Staff Activity & Audit Log"
      subtitle="Full chronological history across Admin, Room Staff, and Stock Staff — including portal sign-ins/outs, bank transfer approvals & rejections, room status changes, inventory updates, and account changes."
    />
  );
}
