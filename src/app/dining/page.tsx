import type { Metadata } from 'next';
import { PublicMenuPage } from '@/components/menu/PublicMenuPage';

export const metadata: Metadata = {
  title: 'Restaurant & Lounge Menu | Paramount Place Hotel & Suites — Ibadan',
  description:
    'Explore the live Paramount Place Restaurant & Lounge menu — Nigerian classics, continental dishes, grills, cocktails, wines, and fine spirits.',
};

export default function DiningRoutePage() {
  return <PublicMenuPage />;
}
