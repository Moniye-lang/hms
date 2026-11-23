import type { Metadata } from 'next';
import './globals.css';
import { Header } from '@/components/layout/Header';
import { DemoJourneyAssistant } from '@/components/demo/DemoJourneyAssistant';

export const metadata: Metadata = {
  title: 'The Grand Paramount Hotel & Suites | Management System Demo',
  description:
    'Full-featured luxury hotel management demonstration web application spanning public booking, reception operations, restaurant & lounge POS/KDS, and guest portal.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col bg-ivory-100 text-charcoal-900 font-sans antialiased">
        <Header />
        <main className="flex-1 flex flex-col">{children}</main>
        <DemoJourneyAssistant />
      </body>
    </html>
  );
}
