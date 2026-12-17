# Urban Tap

Urban Tap is a slot-based home-services booking app (an Urban Company–style MVP). Customers browse a service catalog and book a fixed time slot, approved providers accept and complete jobs, and an admin manages services, provider approvals, and all bookings.

## Monorepo Structure

```
urban-tap/
├── backend/   # Express + Prisma + PostgreSQL API  (port 4000)
├── admin/     # Next.js admin dashboard            (port 3000)
├── mobile/    # Expo / React Native app (iOS & Android via Expo Go)
├── supabase/  # Optional Supabase local-dev config for hosted Postgres
├── README.md
└── NOTES.md   # Engineering notes
```

The mobile app uses React Navigation + `StyleSheet` with a centralized theme (`mobile/src/theme.ts`) — no NativeWind/Tailwind — so it runs reliably in Expo Go with zero bundler issues.

## Prerequisites

- **Node.js 18+** (and npm)
- **PostgreSQL** — a local instance, or a Supabase Postgres database (`DATABASE_URL`)
- **Expo Go** app on a physical phone (for testing the mobile app on-device; phone and PC must be on the same Wi-Fi/LAN)

## Local Setup

### 1. Backend API

```bash
cd backend
cp .env.example .env        # Windows: copy .env.example .env
```

Edit `.env`:

```env
PORT=4000
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/home_services?schema=public"
JWT_SECRET="replace-with-a-strong-secret-key"
```

```bash
npm install
npx prisma migrate dev
npm run seed
npm run dev
```

The API is now at `http://localhost:4000/api` (health check: `GET /api/health`). The server binds `0.0.0.0`, so it is reachable from other devices on your LAN — this is what Expo Go needs.

### 2. Backend Tests

Tests require a migrated + seeded database (they create and clean up their own unique users/bookings per run):

```bash
cd backend
npm test
```

### 3. Admin Panel

```bash
cd admin
cp .env.example .env.local  # Windows: copy .env.example .env.local
# .env.local should contain: NEXT_PUBLIC_API_URL=http://localhost:4000/api
npm install
npm run dev
```

Open `http://localhost:3000` and sign in with the Admin demo account below.

### 4. Mobile App (Expo)

```bash
cd mobile
cp .env.example .env        # Windows: copy .env.example .env
npm install
npx expo start
```

Set the API URL in `mobile/.env` **before** starting Expo. On a physical phone, `localhost` refers to the phone itself, so use your PC's LAN IP:

```env
EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:4000/api
```

Example: `EXPO_PUBLIC_API_URL=http://192.168.1.42:4000/api` (find your IP with `ipconfig` on Windows or `ifconfig`/`ip addr` on macOS/Linux). Phone and PC must be on the same network. Then scan the QR code with **Expo Go**. (For the Android emulator, use `http://10.0.2.2:4000/api` instead.)

## Demo Credentials

Seeded by `npm run seed` (`backend/prisma/seed.ts`) — 5 users, 8 services, and 3 sample bookings (PENDING, ACCEPTED, and a COMPLETED one the customer can review):

| Role | Email | Password | Provider Status |
|---|---|---|---|
| Admin | `admin@urbanmvp.com` | `Admin@123` | — |
| Customer | `customer@urbanmvp.com` | `Customer@123` | — |
| Provider 1 | `provider1@urbanmvp.com` | `Provider@123` | APPROVED |
| Provider 2 | `provider2@urbanmvp.com` | `Provider@123` | APPROVED |
| Provider 3 | `provider3@urbanmvp.com` | `Provider@123` | PENDING |

Provider 3 demonstrates the approval flow: they see the "pending approval" banner in the mobile app until an admin approves them.

## API & Security Highlights

**Auth & RBAC** — JWT bearer tokens (7-day expiry, `jsonwebtoken`) with bcrypt password hashing. `requireAuth` → `requireRole(...)` → `requireApprovedProvider` middleware chains guard every route; public registration of `ADMIN` accounts is rejected (403). All request bodies are validated with Zod.

**Booking state machine** — `PENDING → ACCEPTED → IN_PROGRESS → COMPLETED`, with `CANCELLED` allowed for a customer's pending booking (or by an admin on any non-completed booking). Invalid transitions return `400`. Reviews are accepted only on `COMPLETED` bookings, exactly once (second review → `409`). The booked price is frozen as `priceSnapshot` at creation time.

**Conflict guards** — Creating a booking and accepting/reassigning one run inside Prisma **Serializable transactions**; the database-level serialization failure (`P2034`) and in-transaction checks are mapped to clear `409` responses — duplicate customer slot ("You already have a booking for this service and time slot") and overlapping provider slot ("You already have an overlapping booking in this time slot").

**Main endpoints** (all under `/api`):

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Services | `GET /services?q=&category=`, `GET /services/:id` |
| Bookings | `POST /bookings`, `GET /bookings/my`, `PATCH /bookings/:id/cancel`, `GET /bookings/available`, `GET /bookings/provider`, `PATCH /bookings/:id/accept`, `PATCH /bookings/:id/status`, `POST /bookings/:id/review` |
| Admin | `GET /admin/metrics`, `POST /admin/services`, `PATCH /admin/services/:id`, `GET /admin/providers`, `PATCH /admin/providers/:id/status`, `GET /admin/bookings?status=`, `PATCH /admin/bookings/:id/reassign`, `PATCH /admin/bookings/:id/cancel` |

Time slots are fixed: `09:00-11:00`, `11:00-13:00`, `14:00-16:00`, `16:00-18:00`; dates are `YYYY-MM-DD` and must be today or in the future.

## Verification

```bash
cd backend && npx tsc --noEmit && npm test   # tests need Postgres + seed
cd admin   && npm run typecheck
cd mobile  && npx tsc --noEmit
```

See `NOTES.md` for engineering notes and bugs encountered during the phased build.
