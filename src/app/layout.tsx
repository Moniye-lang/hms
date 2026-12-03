import type { Metadata } from 'next';
import { Poppins } from 'next/font/google';
import './globals.css';
import { Header } from '@/components/layout/Header';
import { DemoJourneyAssistant } from '@/components/demo/DemoJourneyAssistant';

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-poppins',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Paramount Place | Hotel & Apartments — Ibadan, Oyo State',
  description:
    'A calm sanctuary of modern Nigerian hospitality in Ibadan, Oyo State — 14 curated rooms, 3 private apartments, poolside dining, lounge, and fitness studio.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`h-full ${poppins.variable}`}>
      <body className="min-h-full flex flex-col bg-[#FAF8F5] text-charcoal-900 font-sans antialiased">
        <Header />
        <main className="flex-1 flex flex-col">{children}</main>
        <DemoJourneyAssistant />
      </body>
    </html>
  );
}
