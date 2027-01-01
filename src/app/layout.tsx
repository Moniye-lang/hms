import type { Metadata } from 'next';
import './globals.css';
import { Header } from '@/components/layout/Header';
import { HotelStateSync } from '@/components/layout/HotelStateSync';
import { GlobalStaffAlertWatcher } from '@/components/staff/GlobalStaffAlertWatcher';

export const metadata: Metadata = {
  metadataBase: new URL('https://www.paramountplaceng.com'),
  title: {
    default: 'Paramount Place Hotel & Suites | Akobo, Ibadan',
    template: '%s | Paramount Place Akobo, Ibadan',
  },
  description:
    'Paramount Place Hotel & Suites in Elewuro, Akobo, Ibadan. Modern rooms & suites, courtyard swimming pool, restaurant, evening lounge, gym, and 24/7 power.',
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-image-preview': 'large',
      'max-video-preview': -1,
    },
  },
  keywords: [
    'hotels in Akobo',
    'hotel in Akobo Ibadan',
    'best hotels in Akobo',
    'hotels in Elewuro Akobo',
    'hotels in Ibadan',
    'Akobo Ibadan hotel',
    'Paramount Place Hotel',
    'Paramount Place Ibadan',
    'luxury hotel in Akobo Oyo State',
  ],
  applicationName: 'Paramount Place',
  manifest: '/manifest.json',
  alternates: {
    canonical: 'https://www.paramountplaceng.com',
  },
  icons: {
    icon: [
      { url: '/icon-192.png', type: 'image/png', sizes: '192x192' },
      { url: '/icon-48.png', type: 'image/png', sizes: '48x48' },
      { url: '/icon-512.png', type: 'image/png', sizes: '512x512' },
      { url: '/favicon.ico', type: 'image/x-icon', sizes: '48x48' },
    ],
    shortcut: [{ url: '/favicon.ico', type: 'image/x-icon' }],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    type: 'website',
    locale: 'en_NG',
    url: 'https://www.paramountplaceng.com',
    siteName: 'Paramount Place',
    title: 'Paramount Place Hotel & Suites | Akobo, Ibadan',
    description:
      'Paramount Place Hotel & Suites in Elewuro, Akobo, Ibadan. Modern rooms & suites, courtyard swimming pool, restaurant, evening lounge, gym, and 24/7 power.',
    images: [
      {
        url: '/IMG_1232.jpg',
        width: 1600,
        height: 1200,
        alt: 'Paramount Place — Luxury Hotel & Courtyard Pool in Akobo, Ibadan',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Paramount Place Hotel & Suites | Akobo, Ibadan',
    description:
      'Paramount Place Hotel & Suites in Elewuro, Akobo, Ibadan. Modern rooms & suites, courtyard swimming pool, restaurant, evening lounge, gym, and 24/7 power.',
    images: ['/IMG_1232.jpg'],
  },
};

const HOTEL_JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': 'https://www.paramountplaceng.com/#website',
      url: 'https://www.paramountplaceng.com',
      name: 'Paramount Place',
      alternateName: 'Paramount Place Hotel & Suites Akobo, Ibadan',
    },
    {
      '@type': 'Hotel',
      '@id': 'https://www.paramountplaceng.com/#hotel',
      name: 'Paramount Place Hotel & Suites',
      description:
        'A calm, modern hotel in Elewuro, Akobo, Ibadan, Oyo State featuring curated rooms and suites, a courtyard swimming pool, Nigerian & continental restaurant, evening lounge, fitness studio, and 24/7 uninterrupted power.',
      url: 'https://www.paramountplaceng.com',
      logo: 'https://www.paramountplaceng.com/icon-512.png',
      image: [
        'https://www.paramountplaceng.com/IMG_1232.jpg',
        'https://www.paramountplaceng.com/IMG_6330_edited.jpg',
        'https://www.paramountplaceng.com/IMG_1140.jpg',
      ],
      telephone: '+2347078819420',
      email: 'Paramountplace664@gmail.com',
      priceRange: '₦40,500 - ₦63,000',
      currenciesAccepted: 'NGN',
      checkinTime: '12:00',
      checkoutTime: '12:00',
      numberOfRooms: 17,
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Elewuro, Akobo',
        addressLocality: 'Ibadan',
        addressRegion: 'Oyo State',
        addressCountry: 'NG',
      },
      areaServed: ['Akobo', 'Elewuro', 'Ibadan', 'Oyo State', 'Nigeria'],
      amenityFeature: [
        { '@type': 'LocationFeatureSpecification', name: 'Courtyard Swimming Pool', value: true },
        { '@type': 'LocationFeatureSpecification', name: '24/7 Uninterrupted Power Supply', value: true },
        { '@type': 'LocationFeatureSpecification', name: 'Free Wi-Fi & Streaming', value: true },
        { '@type': 'LocationFeatureSpecification', name: 'Complimentary Breakfast', value: true },
        { '@type': 'LocationFeatureSpecification', name: 'Restaurant & In-Room Dining', value: true },
        { '@type': 'LocationFeatureSpecification', name: 'Evening Lounge & Bar', value: true },
        { '@type': 'LocationFeatureSpecification', name: 'Private Fitness Studio (Gym)', value: true },
        { '@type': 'LocationFeatureSpecification', name: 'Complimentary Laundry Service', value: true },
        { '@type': 'LocationFeatureSpecification', name: 'Free On-Site Parking', value: true },
      ],
    },
    {
      '@type': 'FAQPage',
      '@id': 'https://www.paramountplaceng.com/#faq',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'Where is Paramount Place Hotel located in Akobo, Ibadan?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Paramount Place Hotel & Suites is located in Elewuro, Akobo, Ibadan, Oyo State, Nigeria — easily accessible from Akobo main road and surrounding Ibadan districts.',
          },
        },
        {
          '@type': 'Question',
          name: 'How much are hotel rooms at Paramount Place in Akobo?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Direct online rates start from ₦40,500 per night for Classic Rooms, ₦49,500 for Deluxe Rooms, ₦58,500 for the Executive Suite, and ₦63,000 for Balcony Suites (up to 2 guests for Classic & Deluxe rooms, and up to 4 guests for Executive & Balcony Suites).',
          },
        },
        {
          '@type': 'Question',
          name: 'What amenities are included when staying at Paramount Place Akobo?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Every room stay includes complimentary breakfast, free swimming pool access, free Wi-Fi, free streaming platforms, resident gym access, complimentary laundry, and 24/7 power supply.',
          },
        },
        {
          '@type': 'Question',
          name: 'What are check-in and check-out times, and how do I book a room?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Check-in starts from 12:00 PM and check-out is by 12:00 PM with a 24-hour front desk. You can book directly online on our website or call 07078819420.',
          },
        },
      ],
    },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Poppins:wght@300;400;500;600;700;800;900&display=swap"
        />
        <meta name="theme-color" content="#1E293B" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(HOTEL_JSON_LD) }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#FDF8E7] text-[#1E293B] font-sans antialiased">
        <HotelStateSync />
        <GlobalStaffAlertWatcher />
        <Header />
        <main className="flex-1 flex flex-col">{children}</main>
      </body>
    </html>
  );
}
