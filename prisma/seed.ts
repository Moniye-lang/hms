/**
 * Prisma Seed Script (for PostgreSQL via `npx prisma db seed`)
 * Seeds 4 room types, 17 rooms (101–204 + Apt 1–3), rate rules, and 1 admin user.
 */
import { hashPassword } from '../src/server/auth';

export const SEED_ROOM_TYPES = [
  {
    id: 'rt-standard',
    name: 'Classic',
    description: 'Calm sanctuary in Akobo, Ibadan with warm modern finishes and courtyard light.',
    basePrice: 40500,
    capacity: 2,
    bedType: '1 King Bed',
    amenities: ['24/7 Power', 'Free Wi-Fi', 'Free Streaming Platforms', 'Complimentary Breakfast', 'Free Swimming', 'Free Gym', 'Free Laundry'],
    images: ['/Smoothly Made Hotel Room Bed.png', '/IMG_1193.jpg', '/IMG_0680.JPG', '/IMG_0682.JPG'],
  },
  {
    id: 'rt-executive',
    name: 'Deluxe',
    description: 'Spacious room with dedicated lounge seating and ergonomic study desk.',
    basePrice: 49500,
    capacity: 2,
    bedType: '1 King Bed',
    amenities: ['24/7 Power', 'Free Wi-Fi', 'Free Streaming Platforms', 'Complimentary Breakfast', 'Free Swimming', 'Free Gym', 'Free Laundry'],
    images: ['/Smoothly Made Hotel Room Bed.png', '/IMG_1193.jpg', '/IMG_0680.JPG', '/IMG_0682.JPG'],
  },
  {
    id: 'rt-grand',
    name: 'Executive Suite',
    description: 'Generous suite with a dedicated living room area, dual vanity, and complimentary breakfast.',
    basePrice: 58500,
    capacity: 4,
    bedType: '1 California King & Living Room',
    amenities: ['Living Room Area', '24/7 Power', 'Free Wi-Fi', 'Free Streaming Platforms', 'Complimentary Breakfast', 'Free Swimming', 'Free Gym', 'Free Laundry'],
    images: ['/IMG_6330_edited.jpg', '/IMG_1261_edited_v2.jpg', '/IMG_6335_smoothed_v2.jpg', '/IMG_6343.jpg', '/IMG_0714.JPG'],
  },
  {
    id: 'rt-apartment',
    name: 'Balcony Suite',
    description: 'Signature suite with a dedicated living room area, private outdoor balcony, and scenic balcony views.',
    basePrice: 63000,
    capacity: 4,
    bedType: '1 Super King & Balcony View',
    amenities: ['Living Room Area', 'Balcony View', 'Private Balcony', '24/7 Power', 'Free Wi-Fi', 'Free Streaming Platforms', 'Complimentary Breakfast', 'Free Swimming', 'Free Gym', 'Free Laundry'],
    images: ['/IMG_1221_smoothed_v3.jpg', '/IMG_1209.jpg', '/IMG_0714.JPG', '/IMG_0699.JPG'],
  },
];

export const SEED_ADMIN_USER = {
  id: 'staff-admin-001',
  email: 'admin@paramountplace.ng',
  passwordHash: hashPassword('ParamountAdmin2026!'),
  role: 'admin' as const,
};
