import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Contact & Directions — Elewuro, Akobo, Ibadan',
  description:
    'Contact Paramount Place Hotel & Suites in Elewuro, Akobo, Ibadan, Oyo State. Call 07078819420 or email Paramountplace664@gmail.com for room reservations and inquiries.',
  alternates: { canonical: '/contact' },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
