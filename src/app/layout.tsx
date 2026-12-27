import type { Metadata } from 'next';
import './globals.css';
import { Header } from '@/components/layout/Header';
import { HotelStateSync } from '@/components/layout/HotelStateSync';
import { GlobalStaffAlertWatcher } from '@/components/staff/GlobalStaffAlertWatcher';

export const metadata: Metadata = {
  title: 'Paramount Place | Hotel & Suites — Ibadan, Oyo State',
  description:
    'A calm sanctuary of modern Nigerian hospitality in Ibadan, Oyo State — curated rooms and suites, poolside dining, lounge, and fitness studio.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Poppins:wght@300;400;500;600;700;800;900&display=swap"
        />
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#1E293B" />
      </head>
      <body className="min-h-full flex flex-col bg-[#FDF8E7] text-[#1E293B] font-sans antialiased">
        <HotelStateSync />
        <GlobalStaffAlertWatcher />
        <Header />
        <main className="flex-1 flex flex-col">{children}</main>
      </body>
    </html>
  );
}
