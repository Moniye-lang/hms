import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '@/server/db';
import { resetRateLimitsForTest } from '@/server/rateLimit';
import { GET as getAvailability } from '@/app/api/availability/route';
import { POST as createBooking } from '@/app/api/bookings/route';
import { GET as manageBooking } from '@/app/api/bookings/manage/route';
import { POST as lookupBooking } from '@/app/api/bookings/lookup/route';
import { PATCH as modifyBooking } from '@/app/api/bookings/[id]/route';
import { POST as cancelBooking } from '@/app/api/bookings/[id]/cancel/route';
import { POST as submitCheckin } from '@/app/api/checkin/route';
import { POST as staffLogin } from '@/app/api/auth/login/route';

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
    // Grand Luxury Suite has 2 rooms (203, 204). Leave only 1 available by setting 203 to maintenance.
    const r203 = db.rooms.find((r) => r.id === 'room-203')!;
    r203.status = 'maintenance';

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
});
