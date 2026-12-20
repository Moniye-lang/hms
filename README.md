# Paramount Place — Hotel & Apartments (Ibadan, Oyo State)

Full-stack Next.js App Router hotel website, booking engine, digital check-in, and admin/worker operations system.

## Local Setup

1. **Copy environment variables**:
   ```bash
   cp .env.example .env
   ```
2. **Install dependencies** (if not already installed):
   ```bash
   npm install
   ```
3. **Run development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Database (PostgreSQL + Prisma)
- Schema: `prisma/schema.prisma` (`room_types`, `rooms`, `rate_rules`, `bookings`, `checkin_details`, `digital_keys`, `staff_users`, `audit_log`)
- Seed data: `prisma/seed.ts` (4 room types, 17 units `101`–`204` + `Apt 1`–`Apt 3`, and admin user `admin@paramountplace.ng` / `ParamountAdmin2026!`)

## API Endpoints
- **Public**: `GET /api/rooms`, `GET /api/rooms/:id`, `GET /api/availability`, `POST /api/bookings`, `GET /api/bookings/manage`, `POST /api/bookings/lookup`, `PATCH /api/bookings/:id`, `POST /api/bookings/:id/cancel`, `GET/POST /api/checkin`
- **Staff/Admin**: `POST /api/auth/login`, `GET/PATCH /api/admin/reservations`, `GET /api/admin/reports`

## Testing
```bash
npx vitest run tests/backend_booking_api.test.ts
npx tsc --noEmit
```
