import type { Metadata } from 'next';
import './globals.css';
import { Header } from '@/components/layout/Header';
import { HotelStateSync } from '@/components/layout/HotelStateSync';
import { GlobalStaffAlertWatcher } from '@/components/staff/GlobalStaffAlertWatcher';

export const metadata: Metadata = {
  metadataBase: new URL('https://www.paramountplaceng.com'),
  title: {
    default: 'Paramount Place | Hotel & Suites — Elewuro, Akobo, Ibadan',
    template: '%s | Paramount Place',
  },
  description:
    'Now open in Elewuro, Akobo, Ibadan, Oyo State — curated rooms & suites, courtyard swimming pool, Nigerian & continental restaurant, evening lounge, and fitness studio. Book directly online.',
  applicationName: 'Paramount Place',
  alternates: {
    canonical: '/',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon-192.png', type: 'image/png', sizes: '192x192' },
      { url: '/icon-512.png', type: 'image/png', sizes: '512x512' },
    ],
    shortcut: ['/favicon.ico'],
    apple: [{ url: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
  },
  openGraph: {
    type: 'website',
    locale: 'en_NG',
    url: 'https://www.paramountplaceng.com',
    siteName: 'Paramount Place',
    title: 'Paramount Place | Hotel & Suites — Elewuro, Akobo, Ibadan',
    description:
      'Curated rooms & suites, courtyard swimming pool, restaurant, evening lounge, and fitness studio in Elewuro, Akobo, Ibadan, Oyo State.',
    images: [
      {
        url: '/IMG_1232.jpg',
        width: 1600,
        height: 1200,
        alt: 'Paramount Place Hotel & Suites — Courtyard Pool & Grounds',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Paramount Place | Hotel & Suites — Ibadan',
    description:
      'Curated rooms & suites, courtyard pool, restaurant, lounge, and fitness studio in Elewuro, Akobo, Ibadan.',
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
      alternateName: 'Paramount Place Hotel & Suites',
    },
    {
      '@type': 'Hotel',
      '@id': 'https://www.paramountplaceng.com/#hotel',
      name: 'Paramount Place Hotel & Suites',
      url: 'https://www.paramountplaceng.com',
      logo: 'https://www.paramountplaceng.com/icon-512.png',
      image: 'https://www.paramountplaceng.com/IMG_1232.jpg',
      telephone: '+2347078819420',
      email: 'Paramountplace664@gmail.com',
      priceRange: '₦40,500 - ₦63,000',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Elewuro, Akobo',
        addressLocality: 'Ibadan',
        addressRegion: 'Oyo State',
        addressCountry: 'NG',
      },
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
        <link rel="manifest" href="/manifest.json" />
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
