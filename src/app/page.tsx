'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useHotelStore } from '@/store';
import { PublicNav } from '@/components/layout/PublicNav';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import {
  BedDouble,
  UtensilsCrossed,
  Wine,
  Calendar,
  Users,
  Search,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  MapPin,
  Phone,
  Mail,
  Award,
  Clock,
  Compass,
  Car,
  Waves,
  Briefcase,
  Wifi,
  ChevronRight,
  Star,
} from 'lucide-react';
import { formatCurrency, getRoleLabel } from '@/lib/formatters';
import { getTodayDateString, getTomorrowDateString } from '@/lib/dateUtils';
import type { RoomCategory } from '@/store/types';

interface FeaturedRoomItem {
  category: RoomCategory;
  name: string;
  tagline: string;
  price: number;
  capacity: number;
  bedConfig: string;
  sizeSqFt: number;
  image: string;
  amenities: string[];
  targetRoomId: string;
}

const featuredRooms: FeaturedRoomItem[] = [
  {
    category: 'Standard Deluxe',
    name: 'Standard Deluxe',
    tagline: 'Quiet inner courtyard sanctuary with handcrafted mahogany furnishings.',
    price: 220,
    capacity: 2,
    bedConfig: '1 King Bed',
    sizeSqFt: 380,
    image: '/images/rooms/standard-deluxe.svg',
    amenities: ['Courtyard View', 'Carrara Marble Bath', 'Nespresso Atelier', 'High-Speed Wi-Fi'],
    targetRoomId: 'room-101',
  },
  {
    category: 'Executive Suite',
    name: 'Executive Suite',
    tagline: 'Expansive corner suite featuring panoramic skyline views and dedicated workspace.',
    price: 380,
    capacity: 3,
    bedConfig: '1 California King + Sofa Bed',
    sizeSqFt: 550,
    image: '/images/rooms/executive-suite.svg',
    amenities: ['Skyline Panorama', 'Separate Living Salon', 'Club Lounge Access', 'Rain Shower & Soaking Tub'],
    targetRoomId: 'room-201',
  },
  {
    category: 'Grand Luxury Suite',
    name: 'Grand Luxury Suite',
    tagline: 'Opulent multi-room suite with private balcony, walk-in dressing room, and dining foyer.',
    price: 580,
    capacity: 4,
    bedConfig: '1 Emperor King + 1 Queen',
    sizeSqFt: 820,
    image: '/images/rooms/grand-luxury.svg',
    amenities: ['Private Balcony', 'Dressing Room', 'Complimentary Champagne', '24/7 Butler Service'],
    targetRoomId: 'room-301',
  },
  {
    category: 'Presidential Penthouse',
    name: 'Presidential Penthouse',
    tagline: 'Top-floor crown jewel with 360° Manhattan views, private elevator foyer, and grand piano.',
    price: 1250,
    capacity: 6,
    bedConfig: '2 Emperor King Master Bedrooms',
    sizeSqFt: 1450,
    image: '/images/rooms/presidential-penthouse.svg',
    amenities: ['Private Elevator', '360° Wrap Terrace', 'Private Chef Kitchen', 'Chauffeured Rolls-Royce'],
    targetRoomId: 'room-401',
  },
];

export default function HomePage() {
  const router = useRouter();
  const rooms = useHotelStore((state) => state.rooms);
  const activeStays = useHotelStore((state) => state.activeStays);
  const reservations = useHotelStore((state) => state.reservations);
  const restaurantOrders = useHotelStore((state) => state.restaurantOrders);
  const loungeOrders = useHotelStore((state) => state.loungeOrders);
  const inventory = useHotelStore((state) => state.inventory);
  const currentRole = useHotelStore((state) => state.currentRole);

  // Search Bar State
  const [searchCheckIn, setSearchCheckIn] = useState(getTodayDateString());
  const [searchCheckOut, setSearchCheckOut] = useState(getTomorrowDateString());
  const [searchGuests, setSearchGuests] = useState('2');

  const occupiedRoomsCount = rooms.filter((r) => r.occupancyStatus === 'OCCUPIED').length;
  const occupancyPercent = rooms.length > 0 ? Math.round((occupiedRoomsCount / rooms.length) * 100) : 0;

  const handleSearchAvailability = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(
      `/booking?checkIn=${encodeURIComponent(searchCheckIn)}&checkOut=${encodeURIComponent(
        searchCheckOut
      )}&guests=${encodeURIComponent(searchGuests)}`
    );
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-ivory-100">
      <PublicNav />

      {/* Hero Section with Official Hotel Imagery */}
      <section
        className="relative py-20 sm:py-28 lg:py-32 bg-navy-950 text-ivory-100 overflow-hidden border-b border-gold-500/20 bg-cover bg-center"
        style={{ backgroundImage: `url('/images/hero-hotel.jpg')` }}
      >
        {/* Dark Luxury Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-navy-950/90 via-navy-950/85 to-navy-950/95 backdrop-blur-[2px]" />
        
        {/* Subtle Luxury Crest Background */}
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-gold-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-gold-500/10 blur-3xl pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center flex flex-col items-center">
          <Badge variant="gold" size="md" className="mb-6 shadow-sm border border-gold-400/40">
            <Sparkles className="w-3.5 h-3.5 mr-1.5 text-gold-600" />
            Historic Landmark &bull; Five-Star Luxury
          </Badge>

          <h1 className="font-serif text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-ivory-50 max-w-5xl leading-tight">
            PARAMOUNT PLACE <br className="hidden sm:inline" />
            <span className="italic font-light text-gold-400">Hotel &amp; Suites</span>
          </h1>

          <p className="mt-6 text-base sm:text-lg text-ivory-300 max-w-3xl font-light leading-relaxed">
            Where early twentieth-century architectural grandeur meets peerless bespoke service. Experience our 24 masterfully appointed suites, Michelin-caliber gastronomy, and seamless digital guest amenities.
          </p>

          {/* Interactive Availability Search Bar */}
          <div className="mt-10 w-full max-w-4xl bg-white/95 backdrop-blur-md rounded-2xl p-4 sm:p-5 shadow-2xl border border-gold-500/30 text-charcoal-900">
            <form onSubmit={handleSearchAvailability} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end text-left">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-gold-600" />
                  Check-In Date
                </label>
                <input
                  type="date"
                  required
                  value={searchCheckIn}
                  min={getTodayDateString()}
                  onChange={(e) => setSearchCheckIn(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-charcoal-300 bg-ivory-50 focus:outline-none focus:ring-2 focus:ring-gold-500 text-charcoal-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-gold-600" />
                  Check-Out Date
                </label>
                <input
                  type="date"
                  required
                  value={searchCheckOut}
                  min={searchCheckIn || getTomorrowDateString()}
                  onChange={(e) => setSearchCheckOut(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-charcoal-300 bg-ivory-50 focus:outline-none focus:ring-2 focus:ring-gold-500 text-charcoal-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-1.5 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-gold-600" />
                  Guests
                </label>
                <select
                  value={searchGuests}
                  onChange={(e) => setSearchGuests(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-charcoal-300 bg-ivory-50 focus:outline-none focus:ring-2 focus:ring-gold-500 text-charcoal-900"
                >
                  <option value="1">1 Guest</option>
                  <option value="2">2 Guests (Couple)</option>
                  <option value="3">3 Guests (Executive)</option>
                  <option value="4">4 Guests (Family Suite)</option>
                  <option value="6">5-6 Guests (Penthouse)</option>
                </select>
              </div>

              <div>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  className="w-full bg-gradient-to-r from-gold-600 via-gold-500 to-gold-600 hover:from-gold-500 hover:to-gold-400 text-charcoal-950 font-bold shadow-md h-[38px] flex items-center justify-center gap-2"
                >
                  <Search className="w-4 h-4 text-charcoal-900" />
                  <span>Check Availability</span>
                </Button>
              </div>
            </form>
          </div>

          {/* Quick Shortcuts */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4 text-xs">
            <Link href="/rooms" className="text-ivory-300 hover:text-gold-300 transition-colors flex items-center gap-1">
              <span>View All 24 Suites</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
            <span className="text-ivory-600">•</span>
            <Link href="/dining" className="text-ivory-300 hover:text-gold-300 transition-colors flex items-center gap-1">
              <span>Explore Gastronomy &amp; Lounge</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
            <span className="text-ivory-600">•</span>
            <Link href="/booking" className="text-gold-400 font-semibold hover:text-gold-300 transition-colors flex items-center gap-1">
              <span>Direct 8-Step Booking Engine</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Hotel Story & Heritage Section */}
      <section className="py-20 bg-white border-b border-ivory-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            {/* Left Story Content */}
            <div className="space-y-6">
              <div className="flex items-center gap-2 text-gold-600 font-serif text-sm tracking-widest uppercase">
                <Award className="w-4 h-4 text-gold-600" />
                <span>Heritage &amp; Excellence Since 1928</span>
              </div>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-charcoal-900 leading-tight">
                An Iconic Haven of Refined Splendor in Manhattan
              </h2>
              <p className="text-sm text-charcoal-600 leading-relaxed font-normal">
                Commissioned during the golden age of American architecture, The Grand Paramount Hotel &amp; Suites stands as a monument to timeless European craftsmanship and modern Manhattan prestige. From our vaulted marble foyer to our hand-carved mahogany crown moldings, every detail whispers quiet distinction.
              </p>
              <p className="text-sm text-charcoal-600 leading-relaxed font-normal">
                Comprising only twenty-four expansive residences across four distinct tiers, each guest is afforded unconditional privacy, 24/7 dedicated Clefs d’Or concierge service, and seamless room-level digital connectivity.
              </p>

              <div className="grid grid-cols-3 gap-6 pt-4 border-t border-ivory-300">
                <div>
                  <p className="font-serif text-3xl font-bold text-gold-700">1928</p>
                  <p className="text-xs text-charcoal-500 mt-1 uppercase tracking-wider">Foundation Year</p>
                </div>
                <div>
                  <p className="font-serif text-3xl font-bold text-navy-900">24</p>
                  <p className="text-xs text-charcoal-500 mt-1 uppercase tracking-wider">Curated Suites</p>
                </div>
                <div>
                  <p className="font-serif text-3xl font-bold text-gold-700">100%</p>
                  <p className="text-xs text-charcoal-500 mt-1 uppercase tracking-wider">Discrete Privacy</p>
                </div>
              </div>

              <div className="pt-2">
                <Link href="/rooms">
                  <Button variant="outline" size="md" rightIcon={<ArrowRight className="w-4 h-4" />}>
                    Explore Accommodations
                  </Button>
                </Link>
              </div>
            </div>

            {/* Right Architectural Showcase Card */}
            <div className="relative">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden shadow-2xl border border-gold-500/30 bg-navy-900 relative group">
                <img
                  src="/images/hero-hotel.svg"
                  alt="The Grand Paramount Hotel Exterior & Architecture"
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-navy-950/80 via-transparent to-transparent" />
                <div className="absolute bottom-6 left-6 right-6 text-ivory-100">
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-gold-400">
                    Grand Architectural Façade
                  </span>
                  <h3 className="font-serif text-xl font-bold text-white mt-1">
                    100 Paramount Boulevard, Manhattan
                  </h3>
                  <p className="text-xs text-ivory-300 mt-1">
                    Steps from Central Park South and Fifth Avenue couture houses.
                  </p>
                </div>
              </div>

              {/* Floating Accolade Badge */}
              <div className="absolute -bottom-6 -left-6 bg-white rounded-xl p-4 shadow-xl border border-gold-300 hidden sm:flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gold-100 flex items-center justify-center text-gold-800">
                  <Star className="w-5 h-5 fill-gold-600 text-gold-600" />
                </div>
                <div>
                  <p className="text-xs font-bold text-charcoal-900">Michelin Guide Recommended</p>
                  <p className="text-[11px] text-charcoal-500">2024 Distinction for Hospitality</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Rooms Showcase */}
      <section className="py-20 bg-ivory-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-gold-700">
                Accommodations
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-charcoal-900 mt-1">
                Curated Suites &amp; Residences
              </h2>
              <p className="text-xs sm:text-sm text-charcoal-500 mt-2 max-w-xl">
                Each suite is designed as an autonomous private residence, pairing bespoke Italian bedding with intuitive environmental automation.
              </p>
            </div>
            <Link href="/rooms">
              <Button variant="outline" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                View All Room Tiers
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredRooms.map((room) => (
              <Card key={room.category} hoverEffect className="flex flex-col justify-between overflow-hidden border-ivory-300">
                <div>
                  <div className="relative aspect-[16/10] bg-navy-900 overflow-hidden">
                    <img
                      src={room.image}
                      alt={room.name}
                      className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                    />
                    <div className="absolute top-3 right-3">
                      <Badge variant="gold" size="sm" className="shadow-sm">
                        {room.capacity} Guests
                      </Badge>
                    </div>
                  </div>

                  <CardContent className="p-5 space-y-3">
                    <div>
                      <div className="flex items-center justify-between text-xs text-charcoal-500 mb-1">
                        <span>{room.bedConfig}</span>
                        <span>{room.sizeSqFt} sq ft</span>
                      </div>
                      <h3 className="font-serif text-lg font-bold text-charcoal-900">
                        {room.name}
                      </h3>
                      <p className="text-xs text-charcoal-600 mt-1 line-clamp-2 leading-relaxed">
                        {room.tagline}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {room.amenities.slice(0, 2).map((amenity, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded text-[10px] font-medium bg-ivory-200 text-charcoal-700"
                        >
                          {amenity}
                        </span>
                      ))}
                    </div>
                  </CardContent>
                </div>

                <div className="p-5 pt-0 border-t border-ivory-200 mt-2">
                  <div className="flex items-baseline justify-between mb-4">
                    <span className="text-xs text-charcoal-500">Nightly Rate</span>
                    <div className="text-right">
                      <span className="font-serif text-xl font-bold text-gold-700">
                        {formatCurrency(room.price)}
                      </span>
                      <span className="text-[11px] text-charcoal-500"> / night</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Link href={`/rooms/${room.targetRoomId}`}>
                      <Button variant="ghost" size="sm" className="w-full text-xs">
                        Details
                      </Button>
                    </Link>
                    <Link href={`/booking?roomId=${room.targetRoomId}`}>
                      <Button variant="primary" size="sm" className="w-full text-xs bg-gold-600 hover:bg-gold-500 text-charcoal-950 font-semibold">
                        Book Now
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Dining & Lounge Dual Showcase */}
      <section className="py-20 bg-white border-y border-ivory-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-semibold uppercase tracking-widest text-gold-700">
              Gastronomic Excellence
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-charcoal-900 mt-1">
              Culinary Artistry &amp; Artisan Mixology
            </h2>
            <p className="text-xs sm:text-sm text-charcoal-500 mt-2">
              From our Michelin-inspired main dining room to our discreet cocktail sanctuary, delight in unforgettable flavor profiles.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
            {/* The Paramount Restaurant */}
            <Card hoverEffect className="overflow-hidden border-ivory-300 flex flex-col justify-between">
              <div>
                <div className="relative aspect-[16/9] bg-navy-950 overflow-hidden">
                  <img
                    src="/images/restaurant/restaurant-main.svg"
                    alt="The Paramount Dining Room"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-4 left-4">
                    <Badge variant="gold" size="sm">Michelin-Inspired</Badge>
                  </div>
                </div>
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-gold-700 uppercase tracking-wider">
                    <UtensilsCrossed className="w-4 h-4" />
                    <span>The Paramount Dining Room</span>
                  </div>
                  <h3 className="font-serif text-2xl font-bold text-charcoal-900">
                    Contemporary American Haute Cuisine
                  </h3>
                  <p className="text-xs text-charcoal-600 leading-relaxed font-normal">
                    Under the leadership of Executive Chef Laurent Mercier, each seasonal tasting menu celebrates sustainably foraged ingredients, Hokkaido seafood, and Japanese A5 Wagyu.
                  </p>

                  <div className="space-y-2 pt-2 border-t border-ivory-200">
                    <p className="text-xs font-semibold text-charcoal-800 uppercase tracking-wider">
                      Signature Selections
                    </p>
                    <div className="flex justify-between items-center text-xs py-1 border-b border-ivory-100">
                      <span className="font-medium text-charcoal-800">Pan-Seared Hokkaido Scallops</span>
                      <span className="font-serif font-bold text-gold-700">$28.00</span>
                    </div>
                    <div className="flex justify-between items-center text-xs py-1 border-b border-ivory-100">
                      <span className="font-medium text-charcoal-800">Miyazaki A5 Wagyu Tenderloin (6 oz)</span>
                      <span className="font-serif font-bold text-gold-700">$85.00</span>
                    </div>
                  </div>
                </CardContent>
              </div>

              <div className="p-6 pt-0">
                <Link href="/dining">
                  <Button variant="outline" size="sm" className="w-full justify-between">
                    <span>View Full Restaurant Menu &amp; Reserve</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>
            </Card>

            {/* The Gilded Obsidian Lounge */}
            <Card hoverEffect className="overflow-hidden border-ivory-300 flex flex-col justify-between">
              <div>
                <div className="relative aspect-[16/9] bg-navy-950 overflow-hidden">
                  <img
                    src="/images/lounge/lounge-main.svg"
                    alt="The Gilded Obsidian Lounge"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-4 left-4">
                    <Badge variant="gold" size="sm">Artisan Mixology</Badge>
                  </div>
                </div>
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-gold-700 uppercase tracking-wider">
                    <Wine className="w-4 h-4" />
                    <span>The Gilded Obsidian Lounge</span>
                  </div>
                  <h3 className="font-serif text-2xl font-bold text-charcoal-900">
                    Artisan Mixology, Vintage Cellar &amp; Live Jazz
                  </h3>
                  <p className="text-xs text-charcoal-600 leading-relaxed font-normal">
                    An intimate evening sanctuary draped in midnight velvet and brass, accompanied by nightly live acoustic jazz and rare single-cask whiskeys.
                  </p>

                  <div className="space-y-2 pt-2 border-t border-ivory-200">
                    <p className="text-xs font-semibold text-charcoal-800 uppercase tracking-wider">
                      Signature Libations
                    </p>
                    <div className="flex justify-between items-center text-xs py-1 border-b border-ivory-100">
                      <span className="font-medium text-charcoal-800">The Paramount Smoked Old Fashioned</span>
                      <span className="font-serif font-bold text-gold-700">$22.00</span>
                    </div>
                    <div className="flex justify-between items-center text-xs py-1 border-b border-ivory-100">
                      <span className="font-medium text-charcoal-800">Imperial Gilded Sazerac</span>
                      <span className="font-serif font-bold text-gold-700">$24.00</span>
                    </div>
                  </div>
                </CardContent>
              </div>

              <div className="p-6 pt-0">
                <Link href="/dining">
                  <Button variant="outline" size="sm" className="w-full justify-between">
                    <span>Explore Lounge Cocktails &amp; Seating</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Luxury Amenities Grid */}
      <section className="py-20 bg-ivory-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-semibold uppercase tracking-widest text-gold-700">
              Uncompromising Standards
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-charcoal-900 mt-1">
              Curated Hotel Amenities
            </h2>
            <p className="text-xs sm:text-sm text-charcoal-500 mt-2">
              Every convenience is orchestrated to ensure an effortless, sovereign stay.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card hoverEffect className="p-6 space-y-3">
              <div className="w-12 h-12 rounded-xl bg-gold-100 text-gold-800 flex items-center justify-center mb-4">
                <Car className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-base font-bold text-charcoal-900">
                White-Glove Valet &amp; EV
              </h3>
              <p className="text-xs text-charcoal-600 leading-relaxed">
                24/7 subterranean secure parking with white-glove valet and Tesla High-Power Superchargers.
              </p>
            </Card>

            <Card hoverEffect className="p-6 space-y-3">
              <div className="w-12 h-12 rounded-xl bg-navy-100 text-navy-800 flex items-center justify-center mb-4">
                <Waves className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-base font-bold text-charcoal-900">
                Rooftop Mineral Pool
              </h3>
              <p className="text-xs text-charcoal-600 leading-relaxed">
                Heated rooftop infinity pool with skyline panorama, private cabanas, and towel attendants.
              </p>
            </Card>

            <Card hoverEffect className="p-6 space-y-3">
              <div className="w-12 h-12 rounded-xl bg-gold-100 text-gold-800 flex items-center justify-center mb-4">
                <Compass className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-base font-bold text-charcoal-900">
                Clefs d’Or Concierge
              </h3>
              <p className="text-xs text-charcoal-600 leading-relaxed">
                Golden Keys concierge team providing priority reservations, private jet logistics, and theater access.
              </p>
            </Card>

            <Card hoverEffect className="p-6 space-y-3">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center mb-4">
                <Briefcase className="w-6 h-6" />
              </div>
              <h3 className="font-serif text-base font-bold text-charcoal-900">
                Paramount Club Lounge
              </h3>
              <p className="text-xs text-charcoal-600 leading-relaxed">
                Exclusive executive salon offering all-day culinary presentations, sommelier tastings, and boardroom.
              </p>
            </Card>
          </div>

          <div className="text-center mt-10">
            <Link href="/amenities">
              <Button variant="outline" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                View Complete Amenities Roster
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Live System Telemetry / Interconnected State Store */}
      <section className="py-12 bg-white border-y border-ivory-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-8">
            <div>
              <h2 className="font-serif text-xl font-bold text-charcoal-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-gold-600" />
                Live State Store Telemetry
              </h2>
              <p className="text-xs text-charcoal-500 mt-0.5">
                Centralized Zustand store synchronizing public booking, front desk reception, and guest portal.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-ivory-200 border border-ivory-300 text-xs text-charcoal-700">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Active Persona: <strong className="text-gold-800">{getRoleLabel(currentRole)}</strong></span>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="bg-ivory-50/70">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-gold-100 text-gold-800">
                  <BedDouble className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[10px] text-charcoal-500 font-semibold uppercase">Total Rooms</p>
                  <p className="font-serif text-xl font-bold text-charcoal-900">{rooms.length}</p>
                  <p className="text-[10px] text-emerald-700 font-medium">
                    {occupancyPercent}% Occupancy ({occupiedRoomsCount} In-House)
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-ivory-50/70">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-navy-100 text-navy-800">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[10px] text-charcoal-500 font-semibold uppercase">Reservations</p>
                  <p className="font-serif text-xl font-bold text-charcoal-900">{reservations.length}</p>
                  <p className="text-[10px] text-navy-700 font-medium">
                    {activeStays.length} active stay folios
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-ivory-50/70">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-amber-100 text-amber-800">
                  <UtensilsCrossed className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[10px] text-charcoal-500 font-semibold uppercase">F&amp;B Orders</p>
                  <p className="font-serif text-xl font-bold text-charcoal-900">
                    {restaurantOrders.length + loungeOrders.length}
                  </p>
                  <p className="text-[10px] text-amber-700 font-medium">Dining &amp; Lounge live</p>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-ivory-50/70">
              <CardContent className="p-4 flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-emerald-100 text-emerald-800">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[10px] text-charcoal-500 font-semibold uppercase">Inventory Items</p>
                  <p className="font-serif text-xl font-bold text-charcoal-900">{inventory.length}</p>
                  <p className="text-[10px] text-emerald-700 font-medium">Automatic recipe deduction</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Location, Contact & Interactive Map Placeholder */}
      <section className="py-20 bg-ivory-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-6">
              <span className="text-xs font-semibold uppercase tracking-widest text-gold-700">
                Prime Location
              </span>
              <h2 className="font-serif text-3xl font-bold text-charcoal-900 leading-tight">
                In the Epicenter of Manhattan Prestige
              </h2>
              <p className="text-xs sm:text-sm text-charcoal-600 leading-relaxed font-normal">
                Perfectly situated on Paramount Boulevard, our address places you within walking distance of Central Park, Lincoln Center for the Performing Arts, Broadway theaters, and world-renowned museum mile.
              </p>

              <div className="space-y-3 pt-2">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-gold-600 shrink-0 mt-1" />
                  <div className="text-xs">
                    <strong className="text-charcoal-900 block font-semibold">Address</strong>
                    <span className="text-charcoal-600">100 Paramount Boulevard, Manhattan, New York, NY 10019</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-gold-600 shrink-0 mt-1" />
                  <div className="text-xs">
                    <strong className="text-charcoal-900 block font-semibold">Telephone Concierge</strong>
                    <span className="text-charcoal-600">+1 (555) 019-8800 (Reservations &amp; Private Guest Services)</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-gold-600 shrink-0 mt-1" />
                  <div className="text-xs">
                    <strong className="text-charcoal-900 block font-semibold">Inquiries</strong>
                    <span className="text-charcoal-600">concierge@grandparamount.com</span>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <Link href="/contact">
                  <Button variant="outline" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                    View Detailed Directions &amp; Transit
                  </Button>
                </Link>
              </div>
            </div>

            {/* Interactive Map Placeholder */}
            <div className="bg-navy-950 rounded-2xl p-6 text-ivory-100 shadow-xl border border-gold-500/20 relative overflow-hidden">
              <div className="aspect-[4/3] rounded-xl bg-navy-900 border border-navy-800 p-6 flex flex-col justify-between relative">
                {/* Map Graphic Simulation */}
                <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#c5a880_1px,transparent_1px)] [background-size:16px_16px]" />
                
                <div className="flex items-center justify-between text-xs text-gold-400 font-mono">
                  <span>LAT 40.7638° N</span>
                  <span>LON 73.9782° W</span>
                </div>

                <div className="flex flex-col items-center justify-center my-auto text-center space-y-3 relative z-10">
                  <div className="w-12 h-12 rounded-full bg-gold-500/20 text-gold-400 flex items-center justify-center border border-gold-400/50 shadow-lg">
                    <MapPin className="w-6 h-6 text-gold-400" />
                  </div>
                  <div>
                    <h4 className="font-serif text-lg font-bold text-white">The Grand Paramount</h4>
                    <p className="text-xs text-ivory-300">Central Park South &amp; Fifth Ave</p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-ivory-400 border-t border-navy-800 pt-3">
                  <span>JFK Int. Airport: 45 min</span>
                  <span>LaGuardia: 30 min</span>
                  <span>Grand Central: 8 min</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Primary Canonical Demo Guest Callout */}
      <section className="py-10 bg-ivory-200/70 border-t border-ivory-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-gold-500/20 text-gold-800 flex items-center justify-center font-serif text-lg font-bold border border-gold-400">
              AV
            </div>
            <div>
              <p className="text-[10px] text-charcoal-500 font-semibold uppercase tracking-wider">
                Canonical 15-Step Journey Primary Subject
              </p>
              <h3 className="font-serif text-base sm:text-lg font-bold text-charcoal-900">
                Alexander Vance (Room 304 • Grand Luxury Suite)
              </h3>
              <p className="text-xs text-charcoal-600 mt-0.5">
                Active Stay Access Code: <code className="font-mono font-bold text-gold-800 bg-white px-2 py-0.5 rounded border border-gold-300">H7K4P9</code> • Status: Checked-in
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link href="/guest/dashboard">
              <Button variant="primary" size="sm" className="bg-gold-600 hover:bg-gold-500 text-charcoal-950 font-bold">
                Launch Guest Portal (Vance)
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Direct Reservation Call to Action Banner */}
      <section className="py-16 bg-gradient-to-r from-navy-950 via-navy-900 to-navy-950 text-white border-t border-gold-500/20 text-center">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <Badge variant="gold" size="sm">Guaranteed Best Direct Rate</Badge>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight">
            Reserve Your Manhattan Sanctuary Today
          </h2>
          <p className="text-sm text-ivory-300 max-w-xl mx-auto font-light leading-relaxed">
            Experience our interactive 8-step reservation engine with real-time room availability, customized luxury add-ons, simulated zero-credential checkout, and immediate access-code generation.
          </p>
          <div className="pt-2">
            <Link href="/booking">
              <Button
                variant="primary"
                size="lg"
                className="bg-gold-500 hover:bg-gold-400 text-charcoal-950 font-bold px-8 shadow-xl"
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Launch 8-Step Booking Engine
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
