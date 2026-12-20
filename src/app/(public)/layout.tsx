import React from 'react';
import { PublicNav } from '@/components/layout/PublicNav';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { PageTransition } from '@/components/ui/PageTransition';

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex-1 flex flex-col min-h-screen bg-[#FDF8E7] text-[#1E293B]">
      <PublicNav />
      <PageTransition>{children}</PageTransition>
      <PublicFooter />
    </div>
  );
}
