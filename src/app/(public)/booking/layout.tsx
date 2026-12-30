import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Book a Hotel Room in Akobo, Ibadan',
  description:
    'Reserve your stay directly online at Paramount Place Hotel & Suites in Elewuro, Akobo, Ibadan, Oyo State. Best direct nightly rates with free breakfast, swimming pool, and 24/7 power.',
  alternates: { canonical: '/booking' },
};

export default function BookingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
