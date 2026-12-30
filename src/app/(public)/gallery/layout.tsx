import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Photo & Video Gallery — Hotel in Akobo, Ibadan',
  description:
    'Tour Paramount Place Hotel & Suites in Elewuro, Akobo, Ibadan — real photos and video walkthroughs of our rooms, suites, illuminated courtyard swimming pool, restaurant, and evening lounge.',
  alternates: { canonical: '/gallery' },
};

export default function GalleryLayout({ children }: { children: React.ReactNode }) {
  return children;
}
