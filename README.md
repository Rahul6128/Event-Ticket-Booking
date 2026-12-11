# Ticketly - Event Ticket Booking System

A full-stack app for browsing events, booking tickets and managing bookings. Regular users can search for events, book a chosen number of tickets and cancel bookings. Admins can add, edit and delete events and add seats.

- **Backend:** Node.js, TypeScript, Express, SQLite (built into Node, no native packages), JWT auth, Zod validation
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, React Router
- **Tests:** Vitest + Supertest (API), Vitest + Testing Library (UI)

---

## Screenshots

| Events and filters | Booking dialog |
| --- | --- |
| ![Events](docs/screenshots/events.png) | ![Booking](docs/screenshots/book-dialog.png) |

| My bookings | Admin panel |
| --- | --- |
| ![My bookings](docs/screenshots/my-bookings.png) | ![Admin](docs/screenshots/admin.png) |

---

## Running it locally

You need Node.js 22.13 or newer (the API uses the SQLite built into Node).

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env        # optional, defaults work for local dev
npm run seed                # demo admin, demo user and some events
npm run dev                 # http://localhost:4000
```

Demo accounts created by the seed script:

| Role  | Email               | Password      |
| ----- | ------------------- | ------------- |
| Admin | `admin@example.com` | `Admin@12345` |
| User  | `user@example.com`  | `User@12345`  |

Anyone who signs up through the app (or `POST /api/auth/register`) is a regular user. Admin accounts come from the seed script, so a client can never promote itself.

The database is a SQLite file at `backend/data/tickets.db` (change with `DB_FILE`).

### 2. Frontend

```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

In development Vite proxies `/api` to `localhost:4000`, so no extra config is needed. For a deployed backend, set `VITE_API_URL` (see `frontend/.env.example`).

### 3. Tests

```bash
cd backend  && npm test            # API tests
cd backend  && npm run coverage    # with coverage report
cd frontend && npm test            # UI tests
```

---

## API

All routes except register/login need `Authorization: Bearer <token>`.

| Method | Route | Who | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | public | Create an account, returns user and token |
| POST | `/api/auth/login` | public | Log in, returns user and token |
| GET | `/api/events` | user | Upcoming events, soonest first |
| GET | `/api/events/search` | user | Filter by `name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice` |
| GET | `/api/events/:id` | user | One event |
| POST | `/api/events` | admin | Create an event |
| PUT | `/api/events/:id` | admin | Update event details |
| DELETE | `/api/events/:id` | admin | Delete an event |
| POST | `/api/events/:id/add-seats` | admin | `{ "seats": 50 }` |
| POST | `/api/events/:id/book` | user | `{ "tickets": 2 }` |
| GET | `/api/bookings/me` | user | The caller's bookings, newest first |
| POST | `/api/bookings/:id/cancel` | owner | Cancel a booking |

Errors are always JSON: `{ "error": "message", "details": ["field: problem"] }`.

### Business rules and how they are enforced

| Rule | Behaviour |
| --- | --- |
| Unique event code | Codes are upper-cased, so `jazz-1` and `JAZZ-1` clash. Create and update both return **409**. A `UNIQUE` constraint in the database backs this up. |
| Ticket count | Must be a whole JSON number of at least 1. `0`, `-1`, `1.5`, `"2"` give **400**. More than the seats left gives **409**. Seats never change on a rejected request. |
| No past events | Booking an event whose start time has passed gives **409**. Creating an event in the past (or moving one there) gives **400**. |
| Booking record | Stores user, event, tickets, total price (price at booking time x tickets), booking time and status. |
| Cancellation | Only the owner (**403** otherwise), only before the event starts, never twice (**409**). Seats go back to the event in the same transaction. |

---

## Design decisions

- **Layers:** routes (HTTP) -> services (business rules) -> repositories (SQL). Services never touch `req`/`res`, repositories never contain rules. Small pure functions (`validateTicketCount`, `hasStarted`, money helpers) live in `domain/` and are unit tested on their own.
- **Overselling is impossible:** a booking runs in one SQLite transaction, and seats are taken with `UPDATE ... WHERE seats_available >= ?`, so the check and the update cannot be separated. There is a test that fires competing bookings at the last seats.
- **Money in cents:** prices are stored as integers, so totals never pick up floating point errors. The API still speaks plain numbers.
- **Injected clock:** services receive a `clock()` function, so tests can move time to check "event already started" without sleeping or mocking globals.
- **Seats are not editable through PUT:** they change only via bookings, cancellations and `add-seats`, so an edit can't silently clobber the count.
- **Deleting events:** blocked while confirmed bookings exist, so booking history is never destroyed. Once all bookings are cancelled the event can go.
- **Security basics:** bcrypt password hashes, JWTs with an expiry, `helmet`, strict input validation, parameterised SQL everywhere, `LIKE` wildcards in search input are escaped, identical error for wrong password and unknown email.
- **Frontend:** the Book button is disabled for sold out and already-started events, the quantity dialog stops you picking an invalid count and shows the total live, and the Cancel button only appears when the API says `canCancel`.

### Trade-offs and what I would do next

- Tokens live in `localStorage` for simplicity; an `httpOnly` cookie would be safer against XSS.
- SQLite is perfect for this scope; for multiple API instances I would move to PostgreSQL (the repository layer is the only place that would change).
- No pagination yet on the events list.
- Booking and cancellation emails/notifications and payments are out of scope.

---

## Test-driven development

The backend was built test-first: each feature starts with a failing test (red), then the smallest implementation that passes (green), then a refactor. The git history follows that rhythm (`test:` commits followed by `feat:` commits, with `refactor:` commits after).

| Suite | Tests | Result |
| --- | --- | --- |
| Backend (API + domain) | 113 | all passing |
| Frontend (components + logic) | 20 | all passing |

Backend coverage: **96.6% statements, 96.9% lines, 95.9% functions.**

Full output: [`docs/backend-test-report.txt`](docs/backend-test-report.txt) and [`docs/frontend-test-report.txt`](docs/frontend-test-report.txt).

---

## Project structure

```
backend/
  src/
    domain/          pure rules (ticket count, time checks, money)
    repositories/    SQL access, one class per table
    services/        auth, events, bookings (business logic)
    routes/          Express routers
    middleware/      JWT auth, admin guard, error handler
  tests/             API and unit tests
frontend/
  src/
    api/             typed fetch client
    auth/            auth context
    components/      EventCard, BookDialog, forms, modals, toasts
    pages/           events, bookings, admin, login/register
docs/                test reports and screenshots
prompts/             AI chat history
```

---

## My AI Usage

**Tools used:** Claude (Anthropic), through the claude.ai chat interface.

**How I used it:**
- I gave Claude the kata brief and asked it to plan the architecture and generate the first version of the backend, the test suites and the React frontend.
- I used it to draft this README and the seed data.
- I ran the whole test suite myself. A test caught a real bug in the generated code (the register response included the password hash), which was then fixed.

**Reflection:**

I used Claude to plan the architecture and generate the first version of the backend, the tests and the React frontend. I did not treat the output as finished. I ran it myself on Windows, clicked through every feature, and fixed what broke.

**What I reviewed and tested**
- I ran both test suites (113 backend, 20 frontend) and went through the app as a user and as an admin: register, search and filters, booking, cancelling, and the admin screens.
- I read the booking flow to understand how overselling is prevented. The seat check and the seat update happen in one SQLite transaction, so two people can't take the last seat.

**Where the AI was wrong or needed correcting**
- It first used better-sqlite3, which failed to install on my machine because it needed C++ build tools. I reported this, and the project was switched to the SQLite built into Node 22, which needs no compilation.
- The sample events showed 12:30 am because the seed script used UTC. I noticed it in the UI, and I changed the seed to use local time.
- After I deleted the database, my old login token still pointed to a user that no longer existed, and booking crashed. The fix was for the server to answer 401 instead of failing, with a test for it.
- A test caught a security bug in the generated code: the register response included the password hash. It was fixed.

**What I changed or did myself**
- I set up the repository, committed the work in stages, fixed screenshot names that had a double extension, and took the screenshots.

**What I learned**
- A failing test is useful evidence: the password-hash bug and the stale-token crash were both found by running things, not by reading the code.
- Booking rules (ticket count, no past events, cancel only before the start) belong in small pure functions that are easy to test on their own.
- Generated code still needs someone to run it and ask what happens in the unhappy cases.

**About the commit history**
I wrote the code with Claude first, then committed it in stages, with test commits before the matching feature commits. The history follows the red-green order, but it was built after the fact, not by writing each test first. AI-assisted commits carry a Co-authored-by line, and the full conversation is in `prompts/`.

The complete, unedited conversation history is in [`prompts/`](prompts/).
