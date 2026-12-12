# EventPass — Event Ticket Booking System

A full-stack **Event Ticket Booking System** built using **Test-Driven Development (Red → Green → Refactor)** with Node.js, TypeScript, Express, Prisma + SQLite, React, and Tailwind CSS.

---

## Key Features

### Authentication & Role-Based Access Control
- User registration and login (`POST /api/auth/register`, `POST /api/auth/login`) with `bcryptjs` password hashing and JWT bearer tokens.
- Privilege-escalation protection: registration defaults to `USER`; `ADMIN` registration requires a valid `ADMIN_INVITE_CODE`.
- Route protection via `authenticate` and `requireAdmin` middleware.

### Event Management & Discovery
- **Upcoming Events Dashboard:** Lists upcoming events sorted chronologically.
- **Multi-Criteria Search:** Filter events by name, venue, category (`concert`, `conference`, `sports`, `theatre`), date range, and price range.
- **Admin CRUD & Seat Allocation:** Admins can create, update, delete events, and add seats (`POST /api/events/:id/add-seats`).
- **Unique Event Code Enforcement:** Case-insensitive unique `eventCode` checked across both creation and updates (`409 Conflict` on duplicates).

### Ticket Booking & Cancellation Rules
- **Atomic Bookings:** Uses `prisma.$transaction` with a conditional seat-decrement update (`seatsAvailable >= tickets` and `dateTime > now`) so concurrent requests cannot oversell remaining seats.
- **Price Snapshot:** Stores `totalPrice = ticketPrice × tickets` at booking time, preserving historical accuracy even if the event price changes later.
- **Strict Validation:** Rejects non-integer, `< 1`, or over-capacity ticket requests without mutating seat counts, and blocks booking past/started events.
- **Owner-Only Cancellation:** Only the user who made a booking can cancel it before the event starts; cancelling marks the booking `CANCELLED`, restores seats to the event, and blocks duplicate cancellations (`409 Conflict`).

---

## Tech Stack

- **Backend:** Node.js, TypeScript, Express, Prisma ORM, SQLite (file-based `dev.db` / `test.db`), Zod, `bcryptjs`, `jsonwebtoken`
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, React Router, `lucide-react`
- **Testing & CI:** Vitest, Supertest, React Testing Library, `@vitest/coverage-v8`, GitHub Actions (`.github/workflows/ci.yml`)

---

## Project Structure

```text
├── .github/workflows/ci.yml    # CI pipeline (backend + frontend tests & builds)
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma       # User, Event, Booking models
│   │   ├── migrations/         # SQLite migrations
│   │   └── seed.ts             # Demo Admin, User, and upcoming events seed
│   ├── src/
│   │   ├── config/             # Environment config & Prisma client
│   │   ├── middleware/         # JWT auth, role guard, central error handler
│   │   ├── modules/
│   │   │   ├── auth/           # validation, service, controller, routes
│   │   │   ├── events/         # validation, service, controller, routes
│   │   │   └── bookings/       # validation, service, controller, routes
│   │   ├── utils/              # AppError hierarchy, asyncHandler, param parser
│   │   ├── app.ts              # Express app factory (Supertest-ready)
│   │   └── server.ts           # HTTP server entrypoint
│   └── tests/                  # Integration & middleware tests
├── frontend/
│   └── src/
│       ├── api/                # Typed fetch client
│       ├── components/         # Navbar, EventCard, AlertBanner
│       ├── context/            # AuthContext (JWT session state)
│       ├── pages/              # Auth, EventsDashboard, MyBookings, Admin + tests
│       └── utils/              # Date, currency, category badge formatters
├── prompts/                    # Raw unedited AI session history
├── TEST_REPORT.md              # Detailed test & coverage results
└── README.md
```

---

## API Reference

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a new user (optional `adminCode` for Admin) |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT |
| `GET` | `/api/auth/me` | Protected | Return logged-in user profile |
| `POST` | `/api/events` | Admin | Create a new event |
| `GET` | `/api/events` | Protected | List upcoming events (`?includePast=true` for Admin) |
| `GET` | `/api/events/search` | Protected | Search by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| `PUT` | `/api/events/:id` | Admin | Update event details |
| `DELETE` | `/api/events/:id` | Admin | Delete an event |
| `POST` | `/api/events/:id/book` | Protected | Book `{ "tickets": number }` for an upcoming event |
| `POST` | `/api/events/:id/add-seats` | Admin | Add `{ "seats": number }` to an event |
| `GET` | `/api/bookings/me` | Protected | View logged-in user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Protected | Cancel own booking before event starts |

---

## Local Setup & Running Instructions

### Prerequisites
- Node.js `v20+` (developed on `v24.11.0`)
- npm

### 1. Backend Setup

```bash
cd backend
npm install
```

Create `backend/.env` (or copy from `backend/.env.example`):

```env
PORT=4000
DATABASE_URL="file:./dev.db"
JWT_SECRET="local-dev-jwt-secret-key-2026"
JWT_EXPIRES_IN="1d"
ADMIN_INVITE_CODE="INCUBYTE_ADMIN_2026"
```

Run Prisma migrations and seed demo data:

```bash
npx prisma generate
npx prisma migrate dev
npm run seed
```

Start the backend API server (`http://localhost:4000`):

```bash
npm run dev
```

*(Demo seeded credentials: **Admin** `admin@eventpass.dev` / `admin123`, **Customer** `user@eventpass.dev` / `user123`.)*

### 2. Frontend Setup

In a new terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests directly to `http://localhost:4000`.

### 3. Running Tests & Coverage

**Backend tests (with file-based `prisma/test.db`):**

```bash
cd backend
DATABASE_URL="file:./test.db" npx prisma db push --skip-generate
npm run test:coverage
```

**Frontend tests:**

```bash
cd frontend
npm test
```

See [TEST_REPORT.md](./TEST_REPORT.md) for the full test run and coverage breakdown (**48/48 passing**, **97.43%** backend line coverage).

---

## Screenshots

### Login & Registration
![Login Page](docs/screenshots/login.jpg)

### Upcoming Events Dashboard & Search Filters
![Events Dashboard](docs/screenshots/events-dashboard.jpg)

### Ticket Booking & Sold-Out State
![Events Booking](docs/screenshots/events-booking.png)

### My Bookings & Cancellation
![My Bookings](docs/screenshots/my-bookings.png)

### Admin Event & Seat Management
![Admin Panel](docs/screenshots/admin-panel.png)

---

## My AI Usage

### AI Tools Used
- **Google Gemini (Antigravity IDE assistant)** — used in a guided pair-programming / co-building workflow across planning, TDD cycles, code review, and documentation.

### How I Used AI
1. **Requirement Breakdown & Git Setup:** Parsed the assessment specification and FAQ into concrete API contracts, business rules, and a vertical-slice TDD plan; configured Git authorship (`Co-authored-by` trailers) and `.gitignore`.
2. **Design Checkpoints Before Implementation:** Before each backend slice (Auth, Events, Bookings), reviewed architecture decisions together—such as invite-code-guarded admin registration, normalized unique event codes, route ordering for `/search` before `/:id`, and using `prisma.$transaction` with conditional `updateMany` to prevent seat overbooking under concurrent requests.
3. **Strict Red → Green → Refactor Execution:** Generated failing Supertest/Vitest and React Testing Library test suites first, verified genuine failures (`Red`), wrote minimal passing code (`Green`), and refactored into clean layered modules (`validation`, `service`, `controller`, `routes`, and reusable React components) while keeping tests green (`Refactor`).
4. **Debugging Real Edge Cases:** Frontend component tests surfaced a subtle controlled `<input type="number">` bug where clearing an input snapped back to `"1"` mid-typing (`150` instead of `50`, `13` instead of `3`), which was resolved by holding raw draft string state and normalizing on submit.
5. **Raw Session Logs:** The complete, unedited conversation transcript is preserved in [`prompts/`](./prompts/).

### Reflection on How AI Impacted My Workflow
Working slice-by-slice in TDD mode kept AI output small, verifiable, and easy to reason about instead of generating opaque boilerplate all at once. Having failing tests before implementation meant every AI-assisted change had an immediate correctness check, freeing time to focus on domain edge cases (like booking price snapshots, cancellation ownership, and SQLite transaction safety) and clean SOLID separation.
