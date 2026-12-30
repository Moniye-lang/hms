import type { Metadata } from 'next';
import { PublicMenuPage } from '@/components/menu/PublicMenuPage';

export const metadata: Metadata = {
  title: 'Dining & Lounge in Akobo, Ibadan',
  description:
    'Dine at Paramount Place Hotel in Elewuro, Akobo, Ibadan — freshly prepared Nigerian classics, Suya, grilled fish, continental dishes, cocktails, and evening lounge.',
  alternates: { canonical: '/dining' },
};

export default function DiningRoutePage() {
  return <PublicMenuPage />;
}
