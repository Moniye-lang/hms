import type { Metadata } from 'next';
import { PublicMenuPage } from '@/components/menu/PublicMenuPage';

export const metadata: Metadata = {
  title: 'Restaurant & Lounge Menu in Akobo, Ibadan',
  description:
    'Explore the live Paramount Place Restaurant & Lounge menu in Elewuro, Akobo, Ibadan — Nigerian classics, continental dishes, grills, cocktails, wines, and fine spirits.',
  alternates: { canonical: '/menu' },
};

export default function MenuRoutePage() {
  return <PublicMenuPage />;
}
