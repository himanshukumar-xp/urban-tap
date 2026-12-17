# Urban Tap

Urban Tap is a slot-based home-services booking app (an Urban Company–style MVP). Customers browse a service catalog and book a fixed time slot, approved providers accept and complete jobs, and an admin manages services, provider approvals, and all bookings.

## Features

### Roles at a Glance

| Role | Who | What they can do |
|---|---|---|
| `CUSTOMER` | Homeowners | Browse/search services, book a slot, track bookings, cancel pending bookings, rate completed services |
| `PROVIDER` | Service professionals | See open jobs, accept work (only when `APPROVED`), start/complete assigned jobs, view ratings received |
| `ADMIN` | Platform staff | Dashboard metrics, manage the service catalog, approve/suspend providers, monitor/reassign/cancel any booking |

Every booking follows the state machine `PENDING → ACCEPTED → IN_PROGRESS → COMPLETED`, with `CANCELLED` as an exit from early states, and exactly one optional review after completion.

### 1. Authentication, Profiles & Authorization (Backend)

- **Registration** (`POST /api/auth/register`): validates name (≥ 2 chars), a real email, password (≥ 6 chars), optional phone, and a role of `CUSTOMER` or `PROVIDER`. Registering as `ADMIN` is rejected with `403` — admins are seeded/internal only. New providers start with `providerStatus = PENDING`; customers get `null`. Duplicate emails return `409`. Passwords are hashed with bcrypt (10 salt rounds) and never returned by any endpoint.
- **Login** (`POST /api/auth/login`): email is normalized to lowercase; wrong credentials return a generic `401 "Invalid email or password"`. Success returns a JWT (`{ userId }`, 7-day expiry, signed with `JWT_SECRET` — the server refuses to sign tokens if the secret is missing).
- **Current user** (`GET /api/auth/me`): returns the public profile (id, name, email, phone, role, providerStatus, timestamps). Both the mobile app (on startup and on profile focus) and API clients use this to validate/restore sessions.
- **Guard chain**: `requireAuth` (`401` for missing/invalid/expired token or deleted user) → `requireRole(...)` (`403`) → `requireApprovedProvider` (`403` while a provider is `PENDING`/`SUSPENDED`, applied to job discovery, acceptance, and status changes). Services listing uses *optional* auth so guests can browse, while `?includeInactive=true` only takes effect for admins.
- **Ownership checks**: customers can only cancel/review their own bookings (`403` otherwise); only the *assigned* provider can advance a booking's status.
- **Validation & errors**: every request body/query is validated with Zod (`400` with field-level messages, e.g. `address: String must contain at least 5 character(s)`), malformed JSON returns `400`, unknown routes `404`, and all errors use a consistent `{ "error": "..." }` envelope. CORS is enabled and the server binds `0.0.0.0` so phones on the LAN can reach it.

### 2. Service Catalog

- `GET /api/services` — lists **active** services ordered by category then name, with optional `?category=` filter and case-insensitive `?q=` search across name and description. The response also includes the distinct list of active categories. `GET /api/services/:id` fetches one service (`404` if missing).
- **Seeded catalog (8 services)**:

  | Service | Category | Price | Duration |
  |---|---|---|---|
  | Full Home Deep Cleaning | Home Cleaning | ₹1,499 | 180 min |
  | Bathroom Deep Clean | Home Cleaning | ₹499 | 60 min |
  | Tap & Mixer Repair | Plumbing | ₹299 | 45 min |
  | Drain & Sink Unclogging | Plumbing | ₹399 | 60 min |
  | Switchboard & Socket Repair | Electrician | ₹249 | 45 min |
  | Ceiling Fan Installation | Electrician | ₹349 | 60 min |
  | Split AC Foam-Jet Service | AC Repair | ₹599 | 60 min |
  | AC Gas Refill & Checkup | AC Repair | ₹2,199 | 90 min |

- **Admin management**: create (`POST /api/admin/services`) and edit (`PATCH /api/admin/services/:id`) services with name, category, description, positive-integer `basePrice`/`durationMins`, and `isActive`. Duplicate names return `409`. Deactivating a service hides it from customers and blocks new bookings for it (`400 "Service is not active"`), but existing bookings keep their frozen price.

### 3. Booking Creation & Slot Rules

- Customers book with `POST /api/bookings`: `serviceId`, `address` (≥ 5 chars), `scheduledDate`, `timeSlot`, optional `notes`.
- **Dates** must be real calendar dates in `YYYY-MM-DD` format, today or in the future. **Time slots** are fixed: `09:00-11:00`, `11:00-13:00`, `14:00-16:00`, `16:00-18:00`.
- The price is **snapshotted** (`priceSnapshot`) from the service's current `basePrice` at booking time, so later catalog price edits never change existing bookings.
- **Duplicate guard**: the same customer cannot hold two non-cancelled bookings for the same service + date + slot. The check-and-create runs inside a Prisma **Serializable transaction**; both the in-transaction conflict and the database serialization failure (`P2034`) return `409 "You already have a booking for this service and time slot"`.

### 4. Booking Lifecycle & Provider Assignment

| Transition | Who | Endpoint | Rules |
|---|---|---|---|
| `PENDING → ACCEPTED` | Any approved provider | `PATCH /api/bookings/:id/accept` | Only unassigned pending jobs; overlapping same date+slot job for that provider → `409`; already taken → `409 "Booking is no longer available"` |
| `ACCEPTED → IN_PROGRESS` | Assigned provider | `PATCH /api/bookings/:id/status` | "Start Job" |
| `IN_PROGRESS → COMPLETED` | Assigned provider | `PATCH /api/bookings/:id/status` | "Mark Completed" |
| `PENDING → CANCELLED` | Owning customer | `PATCH /api/bookings/:id/cancel` | Later states cannot be customer-cancelled (`400`) |
| `PENDING/ACCEPTED/IN_PROGRESS → CANCELLED` | Admin | `PATCH /api/admin/bookings/:id/cancel` | Completed bookings cannot be cancelled (`400`) |

- Any other transition (e.g. `ACCEPTED → COMPLETED` directly) returns `400 "Invalid booking status transition"`.
- **Job discovery**: `GET /api/bookings/available` (approved providers only) lists all unassigned `PENDING` jobs ordered by date, then slot. `GET /api/bookings/provider` lists the provider's own jobs; `GET /api/bookings/my` lists the customer's bookings (newest first). Responses include the service and the counterpart user's public profile (name/phone, plus email for admins).
- **Admin reassignment** (`PATCH /api/admin/bookings/:id/reassign`): runs in a Serializable transaction — the target must exist, be a `PROVIDER`, be `APPROVED`, and have no overlapping `ACCEPTED`/`IN_PROGRESS` job in that slot (`409`). A `PENDING` booking becomes `ACCEPTED` on assignment; other states keep their status. Completed/cancelled bookings cannot be reassigned (`400`).

### 5. Reviews & Provider Reputation

- `POST /api/bookings/:id/review` — the owning customer may review **once, only after `COMPLETED`**, with an integer rating 1–5 and a 2–500 character comment. Reviewing too early → `400`; a second review → `409` (enforced by both a pre-check and the unique `bookingId` constraint, race-safe via `P2002` handling).
- Reviews surface everywhere they matter: the customer's bookings list shows the submitted stars + comment, the provider's job list shows the rating they received, and the admin Providers page shows each provider's **average rating** (1 decimal) and **completed-jobs count**.

### 6. Customer Mobile App (Expo)

- **Auth**: Urban Company–style minimal login (email/password, black Sign In button with spinner, error banner, register link) with a collapsible **Demo Accounts** box that quick-fills the seeded Customer and Provider 1 credentials. Registration has Name/Email/Phone/Password plus a segmented **Customer | Provider** role toggle (client-side validation mirrors the API rules).
- **Session**: token + user are persisted in AsyncStorage, revalidated against `GET /api/auth/me` on startup (loading screen while restoring), and the root navigator switches stacks by role. An admin signing in on mobile gets a friendly "use the web panel" fallback with Sign Out.
- **Explore**: debounced search (`GET /services?q=`), horizontal category chips (`All`, `Home Cleaning`, `Plumbing`, `Electrician`, `AC Repair`), pull-to-refresh list of service cards showing category pill, name, description, duration in minutes, and bold `₹basePrice`; empty/error states with retry.
- **Book a service** (`ServiceDetail`): service summary, address input, a horizontal **7-day date selector** (`YYYY-MM-DD`), a **2×2 time-slot grid**, optional notes, an inline error banner that clearly surfaces `409` duplicate-slot failures, and a sticky bottom bar with the total price + **Confirm Booking** button.
- **My Bookings**: pull-to-refresh (also refetches on tab focus) list with status badge, service name, date/slot, provider name (or "not assigned"), and price. `PENDING` bookings get an outlined **Cancel Booking** button with a confirmation alert; `COMPLETED` bookings without a review get **Rate Service**, opening a 1–5 star + comment modal; reviewed bookings display the submitted stars and comment.
- **Profile**: avatar/initials card with name, email, phone, role (refreshed on focus) and Sign Out.
- **Navigation**: bottom tabs **Explore** (stack with ServiceDetail) / **Bookings** / **Profile** with vector icons.

### 7. Provider Mobile App (Expo)

- **Approval awareness**: a shared banner appears on the jobs and profile screens whenever `providerStatus !== 'APPROVED'` — "pending approval" vs. "suspended" messaging — plus the status pill on the profile.
- **Available Jobs**: pull-to-refresh list of open `PENDING` jobs (`GET /bookings/available`) with service, price, date/slot, address, and customer name/phone. **Accept Job** assigns the booking; `409` overlap/no-longer-available errors appear in an inline banner. Unapproved providers see a "jobs appear once approved" state instead of raw API errors.
- **My Jobs**: assigned jobs (`GET /bookings/provider`) with **Start Job** (`ACCEPTED → IN_PROGRESS`) and **Mark Completed** (`IN_PROGRESS → COMPLETED`) buttons, status pills, and any customer review received.
- **Profile**: provider info, approval-status badge, refreshed on focus, and Sign Out. Bottom tabs: **Available** / **My Jobs** / **Profile**.

### 8. Admin Web Panel (Next.js)

- **Login & shell**: only `ADMIN` accounts are accepted ("Access denied. This panel is for ADMIN users only."); token + email are kept in `localStorage`. Every panel page is guarded by the admin shell (redirects to `/login` without a token) with a sidebar (mobile drawer), signed-in email, and Sign Out.
- **Overview** (`/`): KPI cards — total users, active (approved) providers, pending providers, and completed revenue (`Σ priceSnapshot` of `COMPLETED` bookings) — plus bookings-by-status counts for all five states and a recent-bookings table (latest 8) linking to the Bookings page.
- **Services** (`/services`): full catalog including inactive services; live search (name/description/category) and category filter; **Add/Edit** modal form (name, category with suggestions, description, price ₹, duration, active/inactive) with positive-integer validation and duplicate-name errors from the API; one-click **Activate/Deactivate** toggle; active/inactive pills and success notices.
- **Providers** (`/providers`): searchable table (name/email) with contact, status pill, completed-jobs count, and average rating; **Approve** action for `PENDING`/`SUSPENDED` providers and **Suspend** for approved ones.
- **Bookings** (`/bookings`): status tabs with counts (`ALL` + all five states), a full table (booking id, created date, customer + contact, service + category, date/slot, provider or "Unassigned", price, status); **Reassign** modal listing only approved providers (with overlap `409`s shown inline) and a confirmation **Cancel** modal for `PENDING`/`ACCEPTED`/`IN_PROGRESS` bookings.
- **Shared UX**: status/provider pills, loading, error-with-retry, and empty states on every page; consistent `₹` INR formatting (`en-IN`).

### 9. Automated Tests (Backend)

Vitest + Supertest integration tests (14 tests, run against a real migrated + seeded database; they generate unique users and a run-specific future date and clean up after themselves):

- `GET /health` returns ok
- `403` guards: customer → admin metrics, customer → available jobs, wrong provider → status patch
- Invalid transitions: `ACCEPTED → COMPLETED` directly (`400`), customer cancelling `ACCEPTED` (`400`)
- Duplicate-slot guard: create twice → `201` then `409`
- Provider overlap guard: accept first (`200`), accept overlapping second → `409`
- Review guards: review before completion (`400`), full `ACCEPTED → IN_PROGRESS → COMPLETED` flow, valid 5-star review (`201`), second review (`409`)

### 10. Data Model (Prisma / PostgreSQL)

- **User** — id, name, unique email, passwordHash, optional phone, `role` (`CUSTOMER|PROVIDER|ADMIN`), nullable `providerStatus` (`PENDING|APPROVED|SUSPENDED`), timestamps.
- **Service** — unique name, category, description, `basePrice` (int ₹), `durationMins`, `isActive`.
- **Booking** — customer, nullable provider, service, address, `scheduledDate`/`timeSlot` strings, `status`, `priceSnapshot`, optional notes; indexed on `(customerId, serviceId, scheduledDate, timeSlot)` and `(providerId, scheduledDate, timeSlot)` to support the conflict checks.
- **Review** — one per booking (`bookingId @unique`), customer, provider, rating 1–5, comment.

### 11. Seed & Demo Data

`npm run seed` is idempotent (upserts by email/service name): the 5 demo users in the credentials table below, the 8 services above, and — only when no bookings exist yet — 3 sample bookings for the demo customer: a `PENDING` Full Home Deep Cleaning tomorrow 09:00–11:00 (visible to providers as an open job), an `ACCEPTED` Tap & Mixer Repair tomorrow 11:00–13:00 with Provider 1, and a `COMPLETED` Split AC service yesterday with Provider 1 that the customer can rate.

### 12. Tech Stack & Configuration

| App | Stack | Key env vars |
|---|---|---|
| `backend/` | Express 5, Prisma 6, PostgreSQL, Zod, jsonwebtoken, bcryptjs, Vitest + Supertest, tsx | `PORT`, `DATABASE_URL`, `JWT_SECRET` |
| `admin/` | Next.js 16, React 19, Tailwind CSS 4, lucide-react | `NEXT_PUBLIC_API_URL` |
| `mobile/` | Expo (React Native, TypeScript), React Navigation (native-stack + bottom-tabs), AsyncStorage, `@expo/vector-icons`, `react-native-safe-area-context`/`screens` — `StyleSheet` + centralized `src/theme.ts`, **no NativeWind** | `EXPO_PUBLIC_API_URL` (fallback `http://localhost:4000/api`) |

Cross-cutting details: prices are always formatted as ₹ with Indian digit grouping; the mobile app uses pull-to-refresh and refetch-on-focus lists; the admin panel updates rows in place for service/provider actions.

**Out of scope by design:** payments, real-time chat/notifications, password reset, custom slot durations, and provider self-approval (approval is admin-only; the mobile app intentionally has no admin tools).

### API Reference

All routes are mounted under `/api` (health also answers at `/health`). `Auth` column: **Public** = no token, **Any** = any logged-in role, otherwise the required role.

| Method & Path | Auth | Description |
|---|---|---|
| `GET /api/health` | Public | Health check → `{ "status": "ok" }` |
| `POST /api/auth/register` | Public | Register customer/provider; `409` duplicate email, `403` for `ADMIN` role |
| `POST /api/auth/login` | Public | Login → `{ token, user }`; `401` on bad credentials |
| `GET /api/auth/me` | Any | Current user's public profile |
| `GET /api/services` | Public (optional auth) | Active services; `?q=` text search, `?category=` filter; admins may add `?includeInactive=true` |
| `GET /api/services/:id` | Public | One service or `404` |
| `POST /api/bookings` | `CUSTOMER` | Create booking (snapshots price); `409` duplicate slot |
| `GET /api/bookings/my` | `CUSTOMER` | Own bookings, newest first, with service/provider/review |
| `PATCH /api/bookings/:id/cancel` | `CUSTOMER` (owner) | Cancel a `PENDING` booking (`400` otherwise) |
| `GET /api/bookings/available` | `PROVIDER` + `APPROVED` | Open unassigned `PENDING` jobs, earliest slot first |
| `GET /api/bookings/provider` | `PROVIDER` | Jobs assigned to the caller, with customer/review |
| `PATCH /api/bookings/:id/accept` | `PROVIDER` + `APPROVED` | Accept an open job; `409` if taken or overlapping |
| `PATCH /api/bookings/:id/status` | `PROVIDER` + `APPROVED` (assigned only) | Advance `ACCEPTED → IN_PROGRESS → COMPLETED`; invalid transition `400` |
| `POST /api/bookings/:id/review` | `CUSTOMER` (owner) | One 1–5★ review per completed booking; `409` if already reviewed |
| `GET /api/admin/metrics` | `ADMIN` | Totals: users, customers, active/pending providers, bookings by status, completed revenue |
| `POST /api/admin/services` | `ADMIN` | Create service; `409` duplicate name |
| `PATCH /api/admin/services/:id` | `ADMIN` | Update any subset of service fields (incl. activate/deactivate) |
| `GET /api/admin/providers` | `ADMIN` | All providers enriched with completed-jobs count + average rating |
| `PATCH /api/admin/providers/:id/status` | `ADMIN` | Set `providerStatus` to `PENDING`, `APPROVED`, or `SUSPENDED` |
| `GET /api/admin/bookings` | `ADMIN` | All bookings (newest first); optional validated `?status=` filter |
| `PATCH /api/admin/bookings/:id/reassign` | `ADMIN` | Assign/reassign an approved provider in a Serializable transaction; `409` on overlap |
| `PATCH /api/admin/bookings/:id/cancel` | `ADMIN` | Cancel any non-completed booking |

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

**Endpoint reference** — see the detailed API table in [API Reference](#api-reference) under Features; in short: Auth (register/login/me), Services (list with `?q=&category=` + get one), Bookings (create, my, cancel, available, provider, accept, status, review), and Admin (metrics, service create/update, providers list/status, bookings list/reassign/cancel), plus `GET /api/health`.

Time slots are fixed: `09:00-11:00`, `11:00-13:00`, `14:00-16:00`, `16:00-18:00`; dates are `YYYY-MM-DD` and must be today or in the future.

## Verification

```bash
cd backend && npx tsc --noEmit && npm test   # tests need Postgres + seed
cd admin   && npm run typecheck
cd mobile  && npx tsc --noEmit
```

See `NOTES.md` for engineering notes and bugs encountered during the phased build.
