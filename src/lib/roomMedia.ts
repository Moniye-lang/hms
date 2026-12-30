import type { MediaSlide } from '@/components/ui/MediaCarousel';
import type { RoomCategory } from '@/store/types';

export type RoomTierKey = 'classic' | 'deluxe' | 'executive' | 'balcony';

export interface RoomCategoryMediaConfig {
  id: RoomTierKey;
  storeCategory: RoomCategory;
  fallbackRoomId: string;
  primaryImage: string;
  slides: MediaSlide[];
}

/**
 * Single source of truth for all room & suite imagery across the entire site
 * (Rooms & Suites, Room Detail, Homepage Carousel, About, Booking, Payment, and Store).
 */
export const ROOM_CATEGORY_MEDIA: Record<RoomTierKey, RoomCategoryMediaConfig> = {
  classic: {
    id: 'classic',
    storeCategory: 'Classic',
    fallbackRoomId: 'room-102',
    primaryImage: '/Smoothly Made Hotel Room Bed.png',
    slides: [
      { src: '/Smoothly Made Hotel Room Bed.png', alt: 'Classic Room' },
      { src: '/IMG_1193.jpg', alt: 'Classic Room Interior' },
      { src: '/IMG_1188_edited.jpg', alt: 'Courtyard Pool View' },
      { src: '/IMG_0682.JPG', alt: 'Paramount Place Grounds' },
      {
        src: 'https://res.cloudinary.com/o9jvbaut/video/upload/f_mp4,vc_h264,ac_aac,q_auto,w_720/v1798536219/IMG_0681.mp4',
        type: 'video',
        alt: 'Classic Room Video Tour',
        poster:
          'https://res.cloudinary.com/o9jvbaut/video/upload/so_50p,f_jpg,q_auto,w_800/v1798536219/IMG_0681.jpg',
      },
    ],
  },
  deluxe: {
    id: 'deluxe',
    storeCategory: 'Deluxe',
    fallbackRoomId: 'room-208',
    primaryImage: '/Smoothly Made Hotel Room Bed.png',
    slides: [
      { src: '/Smoothly Made Hotel Room Bed.png', alt: 'Deluxe Room' },
      { src: '/IMG_1193.jpg', alt: 'Deluxe Room Interior' },
      { src: '/IMG_0680.JPG', alt: 'Courtyard Pool View' },
      { src: '/IMG_0682.JPG', alt: 'Paramount Place Grounds' },
      {
        src: 'https://res.cloudinary.com/o9jvbaut/video/upload/f_mp4,vc_h264,ac_aac,q_auto,w_720/v1798536219/IMG_0681.mp4',
        type: 'video',
        alt: 'Deluxe Room Video Tour',
        poster:
          'https://res.cloudinary.com/o9jvbaut/video/upload/so_50p,f_jpg,q_auto,w_800/v1798536219/IMG_0681.jpg',
      },
    ],
  },
  executive: {
    id: 'executive',
    storeCategory: 'Executive Suite',
    fallbackRoomId: 'room-101',
    primaryImage: '/IMG_6330_edited.jpg',
    slides: [
      { src: '/IMG_6330_edited.jpg', alt: 'Executive Suite' },
      { src: '/IMG_1261_edited_v2.jpg', alt: 'Executive Suite Ambient View' },
      { src: '/IMG_6335_smoothed_v2.jpg', alt: 'Executive Suite Bedroom' },
      { src: '/IMG_6343.jpg', alt: 'Executive Suite Lounge' },
      { src: '/IMG_0714.JPG', alt: 'Courtyard Pool View' },
    ],
  },
  balcony: {
    id: 'balcony',
    storeCategory: 'Balcony Suite',
    fallbackRoomId: 'room-201',
    primaryImage: '/IMG_1221_smoothed_v3.jpg',
    slides: [
      { src: '/IMG_1221_smoothed_v3.jpg', alt: 'Balcony Suite' },
      { src: '/IMG_1209.jpg', alt: 'Balcony Suite Living Space' },
      { src: '/IMG_0714.JPG', alt: 'Paramount Place View' },
      { src: '/IMG_0699.JPG', alt: 'Courtyard Pool View' },
      {
        src: 'https://res.cloudinary.com/o9jvbaut/video/upload/f_mp4,vc_h264,ac_aac,q_auto,w_720/v1798541773/IMG_0383.mp4',
        type: 'video',
        alt: 'Balcony Suite Video Tour',
        poster:
          'https://res.cloudinary.com/o9jvbaut/video/upload/so_1,f_jpg,q_auto,w_800/v1798541773/IMG_0383.jpg',
      },
    ],
  },
};

export function getRoomMediaForCategory(category?: string): RoomCategoryMediaConfig {
  const normalized = (category || '').trim().toLowerCase();
  if (normalized.includes('balcony') || normalized.includes('penthouse') || normalized.includes('apartment')) {
    return ROOM_CATEGORY_MEDIA.balcony;
  }
  if (normalized.includes('executive') || normalized.includes('grand')) {
    return ROOM_CATEGORY_MEDIA.executive;
  }
  if (normalized.includes('deluxe') && !normalized.includes('standard')) {
    return ROOM_CATEGORY_MEDIA.deluxe;
  }
  return ROOM_CATEGORY_MEDIA.classic;
}
