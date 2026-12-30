import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'About Paramount Place — Luxury Hotel in Elewuro, Akobo, Ibadan',
  description:
    'Learn about Paramount Place Hotel & Suites, a modern hospitality sanctuary in Elewuro, Akobo, Ibadan, Oyo State offering luxury rooms, pool, dining, lounge, and 24/7 power.',
  alternates: { canonical: '/about' },
};

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
