import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '@/server/db';
import { resetRateLimitsForTest } from '@/server/rateLimit';
import { GET as getAvailability } from '@/app/api/availability/route';
import { POST as createBooking } from '@/app/api/bookings/route';
import { GET as getPendingBookings } from '@/app/api/bookings/pending/route';
import { POST as decideBooking } from '@/app/api/bookings/[id]/decision/route';
import { POST as checkoutBooking } from '@/app/api/bookings/checkout/route';
import { POST as subscribePush } from '@/app/api/push/subscribe/route';
import { POST as notifyAdminPush } from '@/app/api/push/admin-notify/route';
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

    // 3. Query for 4 guests returns ONLY Executive Suite (rt-grand) and Balcony Suite (rt-apartment)
    const res4 = await getAvailability(
      new Request('http://localhost:3000/api/availability?checkIn=2026-12-20&checkOut=2026-12-22&guests=4')
    );
    expect(res4.status).toBe(200);
    const data4 = await res4.json();
    const fourGuestIds = data4.availableRoomTypes.map((r: any) => r.roomType.id).sort();
    expect(fourGuestIds).toEqual(['rt-apartment', 'rt-grand']);

    // 4. Booking 4 guests succeeds for Executive/Balcony and rejects Classic/Deluxe with 400
    const classic4Res = await createBooking(
      new Request('http://localhost:3000/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomTypeId: 'rt-standard',
          checkIn: '2026-12-26',
          checkOut: '2026-12-27',
          guestsCount: 4,
          guestName: 'Too Many Guests',
          guestEmail: 'toomany@example.com',
          guestPhone: '+2348000000001',
        }),
      })
    );
    expect(classic4Res.status).toBe(400);

    const exec4Res = await createBooking(
      new Request('http://localhost:3000/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomTypeId: 'rt-grand',
          checkIn: '2026-12-26',
          checkOut: '2026-12-27',
          guestsCount: 4,
          guestName: 'Executive Family',
          guestEmail: 'exec4@example.com',
          guestPhone: '+2348000000002',
        }),
      })
    );
    expect(exec4Res.status).toBe(201);

    const balcony4Res = await createBooking(
      new Request('http://localhost:3000/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomTypeId: 'rt-apartment',
          checkIn: '2026-12-26',
          checkOut: '2026-12-27',
          guestsCount: 4,
          guestName: 'Balcony Family',
          guestEmail: 'balcony4@example.com',
          guestPhone: '+2348000000003',
        }),
      })
    );
    expect(balcony4Res.status).toBe(201);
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

  it('sends a one-time checkout appreciation email upon checkout without duplicates or pending-booking leaks', async () => {
    devEmailOutbox.length = 0;
    const staffCookie = makeStaffCookieHeader('room_staff');
    const stockCookie = makeStaffCookieHeader('stock_staff', 'storekeeper1');

    // Auth checks on POST /api/bookings/checkout
    const unauthRes = await checkoutBooking(
      new Request('http://localhost:3000/api/bookings/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reference: 'HX-00000' }),
      })
    );
    expect(unauthRes.status).toBe(401);

    const wrongRoleRes = await checkoutBooking(
      new Request('http://localhost:3000/api/bookings/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: stockCookie },
        body: JSON.stringify({ reference: 'HX-00000' }),
      })
    );
    expect(wrongRoleRes.status).toBe(403);

    // 1. Confirmed guest checks out via POST /api/bookings/checkout -> sends 1 appreciation email
    const create1 = await createBooking(
      new Request('http://localhost:3000/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomTypeId: 'rt-grand',
          roomNumber: '101',
          checkIn: '2027-05-01',
          checkOut: '2027-05-03',
          guestsCount: 2,
          guestName: 'Bola Balogun',
          guestEmail: 'bola@example.com',
          guestPhone: '+2348091234567',
        }),
      })
    );
    const { booking: b1 } = await create1.json();

    await decideBooking(
      new Request(`http://localhost:3000/api/bookings/${b1.id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: staffCookie },
        body: JSON.stringify({ decision: 'accept' }),
      }),
      { params: { id: b1.id } }
    );
    devEmailOutbox.length = 0;

    const checkoutRes1 = await checkoutBooking(
      new Request('http://localhost:3000/api/bookings/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: staffCookie },
        body: JSON.stringify({
          bookingId: b1.id,
          reference: b1.reference,
          roomId: 'room-101',
          roomNumber: '101',
        }),
      })
    );
    expect(checkoutRes1.status).toBe(200);
    const checkoutData1 = await checkoutRes1.json();
    expect(checkoutData1.emailSent).toBe(true);
    expect(checkoutData1.recipient).toBe('bola@example.com');
    expect(devEmailOutbox.length).toBe(1);
    expect(devEmailOutbox[0].template).toBe('checkout_appreciation');
    expect(devEmailOutbox[0].subject).toContain('Thank You for Staying With Us');
    expect(devEmailOutbox[0].html).toContain('Bola Balogun');
    expect(db.rooms.find((r) => r.id === 'room-101')?.status).toBe('available');

    // Calling checkout or Set Available again must NOT send a duplicate email
    const dupCheckout = await checkoutBooking(
      new Request('http://localhost:3000/api/bookings/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: staffCookie },
        body: JSON.stringify({ bookingId: b1.id, reference: b1.reference }),
      })
    );
    expect((await dupCheckout.json()).emailSent).toBe(false);
    expect(devEmailOutbox.length).toBe(1);

    // 2. Confirmed guest checked out via 1-click "Set Available" (PATCH /api/rooms/[id]) -> sends appreciation email
    const create2 = await createBooking(
      new Request('http://localhost:3000/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomTypeId: 'rt-executive',
          roomNumber: '208',
          checkIn: '2027-05-04',
          checkOut: '2027-05-05',
          guestsCount: 2,
          guestName: 'Chidi Nwosu',
          guestEmail: 'chidi@example.com',
          guestPhone: '+2348035556666',
        }),
      })
    );
    const { booking: b2 } = await create2.json();
    await decideBooking(
      new Request(`http://localhost:3000/api/bookings/${b2.id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: staffCookie },
        body: JSON.stringify({ decision: 'accept' }),
      }),
      { params: { id: b2.id } }
    );
    devEmailOutbox.length = 0;

    const freeRoomRes = await patchRoomStatus(
      new Request('http://localhost:3000/api/rooms/room-208', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', cookie: staffCookie },
        body: JSON.stringify({ occupancyStatus: 'AVAILABLE' }),
      }),
      { params: { id: 'room-208' } }
    );
    expect(freeRoomRes.status).toBe(200);
    expect((await freeRoomRes.json()).appreciationEmailsSent).toBe(1);
    expect(devEmailOutbox.length).toBe(1);
    expect(devEmailOutbox[0].to).toBe('chidi@example.com');
    expect(devEmailOutbox[0].template).toBe('checkout_appreciation');

    // 3. Unconfirmed pending booking cleared by Set Available must NOT receive a thank-you email
    const create3 = await createBooking(
      new Request('http://localhost:3000/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomTypeId: 'rt-standard',
          roomNumber: '102',
          checkIn: '2027-05-06',
          checkOut: '2027-05-07',
          guestsCount: 1,
          guestName: 'Pending Guest',
          guestEmail: 'pending@example.com',
          guestPhone: '+2348037778888',
        }),
      })
    );
    expect(create3.status).toBe(201);
    devEmailOutbox.length = 0;

    const clearPendingRes = await patchRoomStatus(
      new Request('http://localhost:3000/api/rooms/room-102', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', cookie: staffCookie },
        body: JSON.stringify({ occupancyStatus: 'AVAILABLE' }),
      }),
      { params: { id: 'room-102' } }
    );
    expect(clearPendingRes.status).toBe(200);
    expect((await clearPendingRes.json()).appreciationEmailsSent).toBe(0);
    expect(devEmailOutbox.length).toBe(0);
  });

  it('allows admin push subscription and staff-to-admin report notifications while enforcing auth', async () => {
    const adminCookie = makeStaffCookieHeader('admin', 'owner');
    const stockCookie = makeStaffCookieHeader('stock_staff', 'storekeeper1');
    const fakeSub = {
      endpoint: 'https://push.example.com/sub/admin-device-1',
      keys: { p256dh: 'test-p256dh-key', auth: 'test-auth-key' },
    };

    // Unauthenticated subscribe rejected
    const unauthSub = await subscribePush(
      new Request('http://localhost:3000/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription: fakeSub, portal: 'admin' }),
      })
    );
    expect(unauthSub.status).toBe(401);

    // Admin can subscribe with portal: 'admin'
    const adminSub = await subscribePush(
      new Request('http://localhost:3000/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: adminCookie },
        body: JSON.stringify({ subscription: fakeSub, portal: 'admin', sendTest: true }),
      })
    );
    expect(adminSub.status).toBe(200);
    expect((await adminSub.json()).portal).toBe('admin');

    // Unauthenticated admin-notify rejected
    const unauthNotify = await notifyAdminPush(
      new Request('http://localhost:3000/api/push/admin-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Test', body: 'Test' }),
      })
    );
    expect(unauthNotify.status).toBe(401);

    // Stock staff can trigger admin report notification
    const staffNotify = await notifyAdminPush(
      new Request('http://localhost:3000/api/push/admin-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: stockCookie },
        body: JSON.stringify({
          title: 'Low Stock Alert',
          body: 'Bag of rice is running low',
          department: 'stock_inventory',
          priority: 'urgent',
        }),
      })
    );
    expect(staffNotify.status).toBe(200);
    expect((await staffNotify.json()).ok).toBe(true);
  });

  it('keeps checked_in online bookings, walk-ins, and payment tags visible on Admin GET /api/hotel-state without regression', async () => {
    const roomStaffCookie = makeStaffCookieHeader('room_staff', 'frontdesk1');
    const adminCookie = makeStaffCookieHeader('admin', 'owner');

    // 1. Online booking created & accepted
    const createOnline = await createBooking(
      new Request('http://localhost:3000/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomTypeId: 'rt-apartment',
          roomNumber: '201',
          checkIn: '2027-06-10',
          checkOut: '2027-06-12',
          guestsCount: 2,
          guestName: 'Kemi Adeola',
          guestEmail: 'kemi@example.com',
          guestPhone: '+2348039990001',
        }),
      })
    );
    expect(createOnline.status).toBe(201);
    const { booking: onlineBooking } = await createOnline.json();

    await decideBooking(
      new Request(`http://localhost:3000/api/bookings/${onlineBooking.id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: roomStaffCookie },
        body: JSON.stringify({ decision: 'accept' }),
      }),
      { params: { id: onlineBooking.id } }
    );

    // 2. Room staff checks in online guest + adds a checked-in walk-in & pushes via POST /api/hotel-state
    const walkInRes = {
      id: 'res-walkin-live-1',
      reference: 'RES-WALKIN-10101',
      guestId: 'guest-walkin-1',
      guestName: 'Seyi Balogun',
      guestEmail: '',
      guestPhone: '+2348039990002',
      roomId: 'room-101',
      roomNumber: '101',
      roomCategory: 'Executive Suite',
      checkInDate: '2027-06-10',
      checkOutDate: '2027-06-11',
      numberOfGuests: 2,
      totalAmount: 58500,
      depositPaid: 58500,
      paymentStatus: 'paid',
      paymentMethod: 'cash',
      paymentTag: 'Cash Paid',
      status: 'checked_in',
      bookingSource: 'front_desk_walkin',
      createdAt: new Date().toISOString(),
    };

    const checkedInOnline = {
      id: onlineBooking.id,
      reference: onlineBooking.reference,
      guestId: 'guest-online-1',
      guestName: onlineBooking.guestName,
      guestEmail: onlineBooking.guestEmail,
      guestPhone: onlineBooking.guestPhone,
      roomId: 'room-201',
      roomNumber: '201',
      roomCategory: 'Balcony Suite',
      checkInDate: onlineBooking.checkIn,
      checkOutDate: onlineBooking.checkOut,
      numberOfGuests: 2,
      totalAmount: onlineBooking.totalPrice,
      depositPaid: onlineBooking.totalPrice,
      paymentStatus: 'paid',
      paymentMethod: 'bank_transfer',
      paymentTag: 'Moniepoint Transfer',
      status: 'checked_in',
      bookingSource: 'direct_web',
      createdAt: onlineBooking.createdAt,
    };

    const postRes = await postHotelState(
      new Request('http://localhost:3000/api/hotel-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: roomStaffCookie },
        body: JSON.stringify({
          data: {
            reservations: [checkedInOnline, walkInRes],
            activeStays: [
              {
                id: 'stay-online-1',
                reservationId: onlineBooking.id,
                guestId: 'guest-online-1',
                guestName: onlineBooking.guestName,
                roomId: 'room-201',
                roomNumber: '201',
                checkInTime: new Date().toISOString(),
                expectedCheckOutDate: onlineBooking.checkOut,
                status: 'active',
                accessCode: 'A1B2C3',
                accessCodeStatus: 'ACTIVE',
                folioId: 'folio-online-1',
              },
            ],
          },
        }),
      })
    );
    expect(postRes.status).toBe(200);

    // 3. Simulate a later bookingDb timestamp bump with an older status on onlineBooking
    db.lastUpdatedAt = Date.now() + 5000;

    // 4. Admin fetches GET /api/hotel-state -> MUST see authenticated: true, both checked_in reservations & payment tags
    const adminStateRes = await getHotelState(
      new Request('http://localhost:3000/api/hotel-state', {
        headers: { cookie: adminCookie },
      })
    );
    expect(adminStateRes.status).toBe(200);
    const adminJson = await adminStateRes.json();
    expect(adminJson.authenticated).toBe(true);
    const adminResList = adminJson.data.reservations as Array<any>;
    const foundOnline = adminResList.find((r) => r.reference === onlineBooking.reference);
    const foundWalkIn = adminResList.find((r) => r.reference === 'RES-WALKIN-10101');
    expect(foundOnline?.status).toBe('checked_in');
    expect(foundOnline?.paymentTag).toBe('Moniepoint Transfer');
    expect(foundWalkIn?.status).toBe('checked_in');
    expect(foundWalkIn?.paymentTag).toBe('Cash Paid');

    // Public caller still gets authenticated: false and rooms only
    const publicRes = await getHotelState(new Request('http://localhost:3000/api/hotel-state'));
    const publicJson = await publicRes.json();
    expect(publicJson.authenticated).toBe(false);
    expect(Object.keys(publicJson.data)).toEqual(['rooms']);
  });
});
