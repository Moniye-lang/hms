import { NextResponse } from 'next/server';
import { db } from '@/server/db';
import { verifyJwt } from '@/server/auth';

export async function GET(req: Request) {
  const cookieHeader = req.headers.get('cookie') || '';
  const match = cookieHeader.match(/paramount_staff_session=([^;]+)/);
  if (!match || !verifyJwt(match[1])) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await db.ensureLoaded(true);

  const totalRooms = db.rooms.length;
  const occupiedRooms = db.rooms.filter((r) => r.status === 'occupied').length;
  const occupancyRate = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;
  const totalRevenue = db.bookings
    .filter((b) => b.status !== 'cancelled')
    .reduce((sum, b) => sum + b.totalPrice, 0);

  return NextResponse.json({
    totalRooms,
    occupiedRooms,
    occupancyRate,
    totalRevenue,
    upcomingArrivals: db.bookings.filter((b) => b.status === 'confirmed' || b.status === 'pre_checked_in').length,
    auditLogsCount: db.auditLogs.length,
  });
}
