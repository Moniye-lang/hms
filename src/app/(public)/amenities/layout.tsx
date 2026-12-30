import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Hotel Amenities in Akobo — Pool, Lounge, Restaurant & Gym',
  description:
    'Discover hotel amenities at Paramount Place in Elewuro, Akobo, Ibadan: courtyard swimming pool, Nigerian & continental restaurant, evening lounge, resident fitness studio, free Wi-Fi, and 24/7 power.',
  alternates: { canonical: '/amenities' },
};

export default function AmenitiesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
