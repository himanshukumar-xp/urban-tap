# Engineering Notes — Urban Tap
Built with OpenCode using a phased specification workflow (Phases 1–7, one verified commit per phase).
Stack: Express + Prisma/PostgreSQL backend, Next.js admin, Expo/React Native mobile (StyleSheet theme, no NativeWind).
Bug: mobile `EmptyState` default icon `inbox-outline` is not a valid Ionicon — caught by `npx tsc --noEmit` (TS2820) after `npm install`; fixed to `file-tray-outline`.
Assumption: Phase 1 backend combined app + listen on localhost; later split into `app.ts` (for supertest) and bound `0.0.0.0` so Expo Go on a physical phone can reach the API over LAN.
Conflict guards use Serializable Prisma transactions with `P2034` mapped to `409` — covered by backend integration tests (duplicate customer slot, overlapping provider slot).
[UPDATE BEFORE PUSH] Add any further bugs found while testing on a real device or from a fresh clone.
