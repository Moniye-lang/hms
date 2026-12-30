import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Rooms & Suites in Akobo, Ibadan — Rates & Availability',
  description:
    'Compare Classic Rooms (₦40,500), Deluxe Rooms (₦49,500), Executive Suite (₦58,500), and Balcony Suites (₦63,000) at Paramount Place Hotel in Elewuro, Akobo, Ibadan. Complimentary breakfast, pool & 24/7 power included.',
  alternates: { canonical: '/rooms' },
};

export default function RoomsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
