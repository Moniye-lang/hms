import type { Metadata } from 'next';
import React from 'react';
import { AdminShell } from '@/components/admin/AdminShell';

export const metadata: Metadata = {
  title: {
    default: 'Paramount Admin',
    template: '%s | Paramount Admin',
  },
  description: 'Executive Dashboard for Paramount Place Hotel & Suites.',
  manifest: '/admin-manifest.json',
  appleWebApp: {
    capable: true,
    title: 'Paramount Admin',
    statusBarStyle: 'black-translucent',
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
