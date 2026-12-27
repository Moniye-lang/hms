import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '@/server/db';
import { resetRateLimitsForTest } from '@/server/rateLimit';
import { GET as getAvailability } from '@/app/api/availability/route';
import { POST as createBooking } from '@/app/api/bookings/route';
import { GET as getPendingBookings } from '@/app/api/bookings/pending/route';
import { POST as decideBooking } from '@/app/api/bookings/[id]/decision/route';
import { PATCH as patchRoomStatus } from '@/app/api/rooms/[id]/route';
import { GET as getHotelState, POST as postHotelState } from '@/app/api/hotel-state/route';
import {
  PORTAL_COOKIE_NAME,
  signPortalSession,
  createSessionExpiry,
  type PortalType,
} from '@/server/portalAuth';
import { devEmailOutbox } from '@/server/email';
import { GET as manageBooking } from '@/app/api/bookings/manage/route';
import { POST as lookupBooking } from '@/app/api/bookings/lookup/route';
import { PATCH as modifyBooking } from '@/app/api/bookings/[id]/route';
import { POST as cancelBooking } from '@/app/api/bookings/[id]/cancel/route';
import { POST as submitCheckin } from '@/app/api/checkin/route';
import { POST as staffLogin } from '@/app/api/auth/login/route';

function makeStaffCookieHeader(portal: PortalType = 'room_staff', username = 'frontdesk1') {
  const token = signPortalSession({
    portal,
    username,
    tv: 1,
    exp: createSessionExpiry(),
  });
  return `${PORTAL_COOKIE_NAME}=${encodeURIComponent(token)}`;
}

describe('Backend Booking, Availability, Token & Check-In API', () => {
  beforeEach(() => {
    db.resetForTest();
    resetRateLimitsForTest();
  });

  it('calculates availability respecting guest capacity, rate rules, and blackouts', async () => {
    // 1. Standard query for 2 guests
    const res1 = await getAvailability(
      new Request('http://localhost:3000/api/availability?checkIn=2026-12-20&checkOut=2026-12-22&guests=2')
    );
    expect(res1.status).toBe(200);
    const data1 = await res1.json();
    expect(data1.availableRoomTypes.length).toBe(4);

    // 2. Add blackout rule on Standard Deluxe
    db.rateRules.push({
      id: 'rule-blackout',
      roomTypeId: 'rt-standard',
      startDate: '2026-12-20',
      endDate: '2026-12-25',
      minStay: 1,
      isBlackout: true,
    });

    const res2 = await getAvailability(
      new Request('http://localhost:3000/api/availability?checkIn=2026-12-20&checkOut=2026-12-22&guests=2')
    );
    const data2 = await res2.json();
    expect(data2.availableRoomTypes.some((r: any) => r.roomType.id === 'rt-standard')).toBe(false);
  });

  it('prevents double-booking under concurrent POST /api/bookings requests', async () => {
    // Executive Suite (rt-grand) has strictly 1 room (101), so two concurrent bookings must return [201, 409].

    const makeReq = (email: string) =>
      new Request('http://localhost:3000/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomTypeId: 'rt-grand',
          checkIn: '2026-12-20',
          checkOut: '2026-12-22',
          guestsCount: 2,
          guestName: 'Concurrent Guest',
          guestEmail: email,
          guestPhone: '+2348000000000',
        }),
      });

    const [resA, resB] = await Promise.all([
      createBooking(makeReq('guestA@example.com')),
      createBooking(makeReq('guestB@example.com')),
    ]);

    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([201, 409]);
  });

  it('supports token-based manage, date modification, and cancellation policy', async () => {
    const createRes = await createBooking(
      new Request('http://localhost:3000/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomTypeId: 'rt-standard',
          checkIn: '2027-01-10',
          checkOut: '2027-01-12',
          guestsCount: 2,
          guestName: 'Adaeze Obi',
          guestEmail: 'adaeze@example.com',
          guestPhone: '+2348011111111',
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const { booking, manageToken } = await createRes.json();
    expect(manageToken).toBeDefined();

    // Manage via token
    const manageRes = await manageBooking(
      new Request(`http://localhost:3000/api/bookings/manage?token=${manageToken}`)
    );
    expect(manageRes.status).toBe(200);

    // Modify dates
    const modRes = await modifyBooking(
      new Request(`http://localhost:3000/api/bookings/${booking.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: manageToken,
          checkIn: '2027-01-10',
          checkOut: '2027-01-13',
        }),
      }),
      { params: { id: booking.id } }
    );
    expect(modRes.status).toBe(200);
    const modData = await modRes.json();
    expect(modData.booking.totalPrice).toBe(40500 * 3);

    // Cancel (> 48h away -> full refund)
    const cancelRes = await cancelBooking(
      new Request(`http://localhost:3000/api/bookings/${booking.id}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: manageToken }),
      }),
      { params: { id: booking.id } }
    );
    expect(cancelRes.status).toBe(200);
    const cancelData = await cancelRes.json();
    expect(cancelData.cancellationPolicyApplied).toBe('free_cancellation');
    expect(cancelData.refundAmount).toBe(40500 * 3);
  });

  it('rate-limits lookup requests and authenticates seeded admin user', async () => {
    for (let i = 0; i < 5; i++) {
      const r = await lookupBooking(
        new Request('http://localhost:3000/api/bookings/lookup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '1.2.3.4' },
          body: JSON.stringify({ reference: 'HX-00000', email: 'nobody@example.com' }),
        })
      );
      expect(r.status).toBe(200);
    }

    const blocked = await lookupBooking(
      new Request('http://localhost:3000/api/bookings/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '1.2.3.4' },
        body: JSON.stringify({ reference: 'HX-00000', email: 'nobody@example.com' }),
      })
    );
    expect(blocked.status).toBe(429);

    const loginRes = await staffLogin(
      new Request('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin@paramountplace.ng', password: 'ParamountAdmin2026!' }),
      })
    );
    expect(loginRes.status).toBe(200);
  });

  it('returns accurate 10%-off rates for all 4 room categories and a direct manageUrl', async () => {
    const expectedRates: Record<string, number> = {
      'rt-standard': 40500,
      'rt-executive': 49500,
      'rt-grand': 58500,
      'rt-apartment': 63000,
    };

    for (const [roomTypeId, nightlyRate] of Object.entries(expectedRates)) {
      const res = await createBooking(
        new Request('http://localhost:3000/api/bookings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            roomTypeId,
            checkIn: '2027-02-10',
            checkOut: '2027-02-12',
            guestsCount: 2,
            guestName: 'Test Guest',
            guestEmail: `guest-${roomTypeId}@example.com`,
            guestPhone: '+2348031234567',
          }),
        })
      );
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.booking.totalPrice).toBe(nightlyRate * 2);
      expect(data.manageUrl).toBe(`/manage?token=${data.manageToken}`);
    }
  });

  it('holds new bookings as pending until room staff accepts or rejects and sends the matching email', async () => {
    devEmailOutbox.length = 0;

    // 1. Guest clicks "I have transferred" -> booking is pending, no email sent yet
    const createRes = await createBooking(
      new Request('http://localhost:3000/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomTypeId: 'rt-executive',
          roomNumber: '208',
          checkIn: '2027-03-10',
          checkOut: '2027-03-11',
          guestsCount: 2,
          guestName: 'Tunde Adeyemi',
          guestEmail: 'tunde@example.com',
          guestPhone: '+2348031234567',
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const { booking: b1 } = await createRes.json();
    expect(b1.status).toBe('pending');
    expect(devEmailOutbox.length).toBe(0);

    // 2. Worker page sees it in GET /api/bookings/pending (requires staff cookie)
    const staffCookie = makeStaffCookieHeader('room_staff');
    const pendingRes = await getPendingBookings(
      new Request('http://localhost:3000/api/bookings/pending', {
        headers: { cookie: staffCookie },
      })
    );
    expect(pendingRes.status).toBe(200);
    const pendingData = await pendingRes.json();
    expect(pendingData.pending.some((p: any) => p.id === b1.id)).toBe(true);

    // 3. Worker confirms transfer -> status becomes confirmed + confirmation email sent
    const acceptRes = await decideBooking(
      new Request(`http://localhost:3000/api/bookings/${b1.id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: staffCookie },
        body: JSON.stringify({ decision: 'accept' }),
      }),
      { params: { id: b1.id } }
    );
    expect(acceptRes.status).toBe(200);
    const acceptData = await acceptRes.json();
    expect(acceptData.booking.status).toBe('confirmed');
    expect(acceptData.emailSent).toBe('confirmation');
    expect(devEmailOutbox.length).toBe(1);
    expect(devEmailOutbox[0].subject).toContain('Booking Confirmed');

    // 4. Second booking rejected by worker -> status becomes cancelled + rejection email with escalation number sent
    const createRes2 = await createBooking(
      new Request('http://localhost:3000/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomTypeId: 'rt-standard',
          roomNumber: '102',
          checkIn: '2027-03-12',
          checkOut: '2027-03-13',
          guestsCount: 1,
          guestName: 'Adaeze Okafor',
          guestEmail: 'adaeze@example.com',
          guestPhone: '+2348091112222',
        }),
      })
    );
    const { booking: b2 } = await createRes2.json();
    const rejectRes = await decideBooking(
      new Request(`http://localhost:3000/api/bookings/${b2.id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: staffCookie },
        body: JSON.stringify({ decision: 'reject' }),
      }),
      { params: { id: b2.id } }
    );
    expect(rejectRes.status).toBe(200);
    const rejectData = await rejectRes.json();
    expect(rejectData.booking.status).toBe('cancelled');
    expect(rejectData.emailSent).toBe('rejection');
    expect(devEmailOutbox.length).toBe(2);
    expect(devEmailOutbox[1].subject).toContain('Could Not Be Confirmed');
    expect(devEmailOutbox[1].html).toContain('Escalation Phone');
  });

  it('syncs room occupied/reserved status from staff to block booking and frees it on release', async () => {
    const staffCookie = makeStaffCookieHeader('room_staff');

    // Staff marks Room 208 (Deluxe) as OCCUPIED via PATCH /api/rooms/room-208
    const occupyRes = await patchRoomStatus(
      new Request('http://localhost:3000/api/rooms/room-208', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', cookie: staffCookie },
        body: JSON.stringify({ occupancyStatus: 'OCCUPIED' }),
      }),
      { params: { id: 'room-208' } }
    );
    expect(occupyRes.status).toBe(200);

    // Attempting to book Room 208 while OCCUPIED returns 409 conflict
    const blockedRes = await createBooking(
      new Request('http://localhost:3000/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomTypeId: 'rt-executive',
          roomNumber: '208',
          checkIn: '2027-04-01',
          checkOut: '2027-04-02',
          guestsCount: 2,
          guestName: 'Blocked Guest',
          guestEmail: 'blocked@example.com',
          guestPhone: '+2348030000001',
        }),
      })
    );
    expect(blockedRes.status).toBe(409);

    // Staff marks Room 208 AVAILABLE again -> booking succeeds and sets room status to reserved
    const freeRes = await patchRoomStatus(
      new Request('http://localhost:3000/api/rooms/room-208', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', cookie: staffCookie },
        body: JSON.stringify({ occupancyStatus: 'AVAILABLE' }),
      }),
      { params: { id: 'room-208' } }
    );
    expect(freeRes.status).toBe(200);

    const okRes = await createBooking(
      new Request('http://localhost:3000/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomTypeId: 'rt-executive',
          roomNumber: '208',
          checkIn: '2027-04-01',
          checkOut: '2027-04-02',
          guestsCount: 2,
          guestName: 'Valid Guest',
          guestEmail: 'valid@example.com',
          guestPhone: '+2348030000002',
        }),
      })
    );
    expect(okRes.status).toBe(201);
    expect(db.rooms.find((r) => r.id === 'room-208')?.status).toBe('reserved');
  });

  it('blocks unauthenticated and wrong-role access to staff APIs and hides PII on public hotel-state', async () => {
    const unauthPending = await getPendingBookings(
      new Request('http://localhost:3000/api/bookings/pending')
    );
    expect(unauthPending.status).toBe(401);

    const unauthDecision = await decideBooking(
      new Request('http://localhost:3000/api/bookings/bkg-fake/decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'accept' }),
      }),
      { params: { id: 'bkg-fake' } }
    );
    expect(unauthDecision.status).toBe(401);

    const unauthRoomPatch = await patchRoomStatus(
      new Request('http://localhost:3000/api/rooms/room-208', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ occupancyStatus: 'OCCUPIED' }),
      }),
      { params: { id: 'room-208' } }
    );
    expect(unauthRoomPatch.status).toBe(401);

    const unauthStatePost = await postHotelState(
      new Request('http://localhost:3000/api/hotel-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: { rooms: [] } }),
      })
    );
    expect(unauthStatePost.status).toBe(401);

    // Public GET /api/hotel-state exposes ONLY rooms availability (never reservations/inventory/reports)
    const publicState = await getHotelState(
      new Request('http://localhost:3000/api/hotel-state')
    );
    expect(publicState.status).toBe(200);
    const publicJson = await publicState.json();
    expect(Object.keys(publicJson.data || {})).toEqual(['rooms']);

    // Stock Staff cannot confirm room bookings (403 Forbidden)
    const stockCookie = makeStaffCookieHeader('stock_staff', 'storekeeper1');
    const forbiddenDecision = await decideBooking(
      new Request('http://localhost:3000/api/bookings/bkg-fake/decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: stockCookie },
        body: JSON.stringify({ decision: 'accept' }),
      }),
      { params: { id: 'bkg-fake' } }
    );
    expect(forbiddenDecision.status).toBe(403);
  });
});
