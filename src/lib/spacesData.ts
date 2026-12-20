import type { MediaSlide } from '@/components/ui/MediaCarousel';

export interface RentableSpace {
  id: 'pool-area' | 'restaurant-space' | 'rooftop-space' | 'vip-lounge-space';
  name: string;
  tagline: string;
  originalRate: number;
  rate: number;
  capacity: string;
  description: string;
  highlights: string[];
  media: MediaSlide[];
}

export const RENTABLE_SPACES: RentableSpace[] = [
  {
    id: 'pool-area',
    name: 'Pool Area',
    tagline: 'Open-Air Courtyard & Poolside Deck',
    originalRate: 120000,
    rate: 108000,
    capacity: 'Up to 60 Guests',
    description:
      'Host unforgettable poolside celebrations, birthday mixers, and evening cocktail receptions around our illuminated Elewuro courtyard pool.',
    highlights: [
      'Full private access to courtyard pool deck',
      'Shaded poolside loungers & seating setup',
      'Dedicated bar & grill service available',
      '24/7 uninterrupted power & gated parking',
    ],
    media: [
      { src: '/IMG_0743.JPG', alt: 'Pool Area — Main Courtyard View' },
      { src: '/IMG_0805.JPG', alt: 'Pool Area — Daytime Grounds' },
      { src: '/IMG_0836.webp', alt: 'Pool Area — Evening Ambience' },
      { src: '/IMG_0668.JPG', alt: 'Pool Area — Surrounding Architecture' },
    ],
  },
  {
    id: 'restaurant-space',
    name: 'Restaurant Space',
    tagline: 'Private Dining Hall & Culinary Service',
    originalRate: 150000,
    rate: 135000,
    capacity: 'Up to 50 Guests',
    description:
      'Reserve our air-conditioned main dining room for private dinners, family luncheons, engagement celebrations, and executive meetings.',
    highlights: [
      'Air-conditioned contemporary dining hall',
      'Custom Nigerian & continental banquet menus',
      'Dedicated waitstaff & table arrangement',
      '24/7 power, free Wi-Fi & gated parking',
    ],
    media: [
      { src: '/IMG_0781.JPG', alt: 'Restaurant Space — Main Dining Room' },
      { src: '/IMG_0783.JPG', alt: 'Restaurant Space — Culinary Presentation' },
      { src: '/IMG_0752.JPG', alt: 'Restaurant Space — Dining Setup' },
      { src: '/IMG_0760.JPG', alt: 'Restaurant Space — Refreshments & Bar' },
    ],
  },
  {
    id: 'rooftop-space',
    name: 'Rooftop Space',
    tagline: 'Elevated Open-Air Terrace in Akobo',
    originalRate: 150000,
    rate: 135000,
    capacity: 'Up to 70 Guests',
    description:
      'An airy elevated terrace ideal for sunset gatherings, acoustic nights, bridal showers, and milestone celebrations under the Ibadan sky.',
    highlights: [
      'Panoramic open-air terrace views',
      'Flexible lounge & banquet seating layouts',
      'Ambient evening lighting & sound-ready setup',
      'Direct kitchen & bar catering access',
    ],
    media: [
      { src: '/IMG_0789.JPG', alt: 'Rooftop Space — Evening View' },
      { src: '/IMG_0738.JPG', alt: 'Rooftop Space — Daytime Exterior' },
      { src: '/IMG_0669.JPG', alt: 'Rooftop Space — Grounds Perspective' },
      { src: '/IMG_0675.JPG', alt: 'Rooftop Space — Terrace Detail' },
    ],
  },
  {
    id: 'vip-lounge-space',
    name: 'VIP Lounge Space',
    tagline: 'Exclusive Private Lounge & Bar',
    originalRate: 200000,
    rate: 180000,
    capacity: 'Up to 40 Guests',
    description:
      'Our most exclusive private event space — plush booth seating, curated bottle and cocktail service, and discreet hospitality for VIP gatherings.',
    highlights: [
      'Private plush booth & sofa seating',
      'Dedicated bartender & bottle service',
      'Discreet entry with 24-hour security',
      'Premium audio-visual & lighting ambience',
    ],
    media: [
      { src: '/IMG_0796.JPG', alt: 'VIP Lounge Space — Main Lounge' },
      { src: '/IMG_0789.JPG', alt: 'VIP Lounge Space — Bar & Seating' },
      { src: '/IMG_0727.JPG', alt: 'VIP Lounge Space — Interior Ambience' },
      { src: '/IMG_0760.JPG', alt: 'VIP Lounge Space — Craft Cocktails' },
    ],
  },
];
