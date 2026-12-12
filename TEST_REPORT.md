# Test Report — Event Ticket Booking System

**Run Date:** 2026-12-12  
**Total Suites:** 9 test files (4 backend, 5 frontend)  
**Total Tests:** 48 passed, 0 failed  

---

## 1. Backend API & Integration Tests (`Vitest + Supertest + SQLite`)

Command: `npm run test:coverage` (in `backend/`)

```text
 ✓ tests/bookings.test.ts (14 tests) 3215ms
 ✓ tests/events.test.ts (11 tests) 1715ms
 ✓ tests/auth.test.ts (12 tests) 1060ms
 ✓ tests/health.test.ts (1 test) 52ms

 Test Files  4 passed (4)
      Tests  38 passed (38)
   Duration  11.51s
```

### Coverage Summary (`v8`)

| File / Module | % Stmts | % Branch | % Funcs | % Lines |
| --- | ---: | ---: | ---: | ---: |
| **All files** | **97.43%** | **87.83%** | **100%** | **97.43%** |
| `src/app.ts` | 100% | 100% | 100% | 100% |
| `src/config/prisma.ts` | 100% | 100% | 100% | 100% |
| `src/middleware/auth.ts` | 86.66% | 83.33% | 100% | 86.66% |
| `src/middleware/errorHandler.ts` | 85.00% | 66.66% | 100% | 85.00% |
| `src/modules/auth/*` | 98.38% | 95.65% | 100% | 98.38% |
| `src/modules/events/*` | 100% | 89.09% | 100% | 100% |
| `src/modules/bookings/*` | 96.40% | 93.75% | 100% | 96.40% |
| `src/utils/*` | 100% | 92.85% | 100% | 100% |

### Verified Backend Scenarios
- **Auth:** Registration (USER & invite-guarded ADMIN), duplicate email conflict (`409`), bcrypt password hashing, JWT login & `/api/auth/me`, missing/invalid token (`401`), non-admin guard (`403`).
- **Events:** Admin-only create/update/delete, unique `eventCode` enforcement across create & update (`409`), upcoming-only chronological listing, search by name/venue/category/date range/price range, invalid range & ID rejection.
- **Bookings & Business Rules:** Transactional ticket booking, total price snapshot at booking time, rejection of `< 1`, fractional, or over-capacity tickets without mutating seats, past-event booking rejection, admin `add-seats`, user-scoped `/api/bookings/me`, owner-only cancellation restoring seats, double-cancel prevention (`409`), post-start cancellation rejection (`400`).

---

## 2. Frontend Component & Page Tests (`Vitest + React Testing Library`)

Command: `npm test` (in `frontend/`)

```text
 ✓ src/App.test.tsx (1 test) 91ms
 ✓ src/pages/MyBookingsPage.test.tsx (1 test) 409ms
 ✓ src/pages/EventsDashboardPage.test.tsx (3 tests) 973ms
 ✓ src/pages/AdminPage.test.tsx (2 tests) 1822ms
 ✓ src/pages/AuthPage.test.tsx (3 tests) 2269ms

 Test Files  5 passed (5)
      Tests  10 passed (10)
   Duration  14.57s
```

### Verified Frontend Scenarios
- **AuthPage:** Sign-in flow, create-account toggle with optional Admin Invite Code, inline server error display.
- **EventsDashboardPage:** Renders upcoming events, disables **Book** button for sold-out and already-started events, books custom ticket quantity and updates remaining seats, dispatches multi-filter searches.
- **MyBookingsPage:** Lists bookings with status badges, renders **Cancel Booking** only for upcoming `CONFIRMED` bookings, handles cancellation state update.
- **AdminPage:** Creates new events, adds seats to existing events, and deletes events.
