'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function GuestIndexPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/guest/dashboard');
  }, [router]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] text-center">
      <div className="w-8 h-8 border-2 border-gold-500 border-t-transparent rounded-full animate-spin mb-3" />
      <p className="text-xs text-slate-400">Loading guest portal...</p>
    </div>
  );
}
