/**
 * Prisma Seed Script (for PostgreSQL via `npx prisma db seed`)
 * Seeds 4 room types, 17 rooms (101–204 + Apt 1–3), rate rules, and 1 admin user.
 */
import { hashPassword } from '../src/server/auth';

export const SEED_ROOM_TYPES = [
  {
    id: 'rt-standard',
    name: 'Classic',
    description: 'Calm sanctuary in Akobo, Ibadan with warm oak millwork and courtyard light.',
    basePrice: 40500,
    capacity: 2,
    bedType: '1 King Bed',
    amenities: ['Free Wi-Fi', 'Free Streaming Platforms', 'Complimentary Breakfast', 'Free Swimming', 'Free Laundry'],
    images: ['/IMG_0674.JPG'],
  },
  {
    id: 'rt-executive',
    name: 'Deluxe',
    description: 'Spacious room with dedicated lounge seating and ergonomic study desk.',
    basePrice: 49500,
    capacity: 2,
    bedType: '1 King Bed & Workstation',
    amenities: ['Workstation', 'Free Wi-Fi', 'Free Streaming Platforms', 'Complimentary Breakfast', 'Free Swimming', 'Free Laundry'],
    images: ['/IMG_0812.JPG'],
  },
  {
    id: 'rt-grand',
    name: 'Executive Suite',
    description: 'Generous suite with private lounge seating, dual vanity, and complimentary breakfast.',
    basePrice: 58500,
    capacity: 3,
    bedType: '1 California King & Lounge',
    amenities: ['Private Lounge', 'Free Wi-Fi', 'Free Streaming Platforms', 'Complimentary Breakfast', 'Free Swimming', 'Free Laundry'],
    images: ['/IMG_0777.JPG'],
  },
  {
    id: 'rt-apartment',
    name: 'Balcony Suite',
    description: 'Signature suite with private outdoor balcony and scenic balcony views.',
    basePrice: 63000,
    capacity: 4,
    bedType: '1 Super King & Balcony View',
    amenities: ['Balcony View', 'Private Balcony', 'Free Wi-Fi', 'Complimentary Breakfast', 'Free Swimming', 'Free Laundry'],
    images: ['/IMG_0697.JPG'],
  },
];

export const SEED_ADMIN_USER = {
  id: 'staff-admin-001',
  email: 'admin@paramountplace.ng',
  passwordHash: hashPassword('ParamountAdmin2026!'),
  role: 'admin' as const,
};
