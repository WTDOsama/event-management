# Gatherly — Event Management System

A complete event discovery, registration and organizer-management application built with **React, Vite, Node.js, Express and MongoDB**. It includes a polished interactive demo and a production-ready REST API with JWT authentication, QR tickets, email notifications, analytics and CSV exports.

## Highlights

- Responsive discovery dashboard with search, category/city/date/price filters, sorting and pagination
- Featured events, trending events and a personal schedule
- Event details with agenda, organizer information, venue map link and related events
- Attendee registration with seat limits, duplicate-ticket prevention and instant digital QR tickets
- Ticket cancellation, calendar (`.ics`) downloads and upcoming/past/cancelled views
- Event builder with validation, cover selection, live preview, drafts, editing and publishing
- Organizer attendee lists, manual check-in and CSV export
- Admin analytics, recent registrations, category breakdowns and quick ticket verification
- Profile editing, notification preferences and demo-data reset
- Production API with bcrypt, JWT, role-based authorization, Nodemailer, reminder scheduling and atomic booking

## Two ways to run it

### 1. Interactive frontend demo — no database required

The demo persists events, profile changes and registrations in `localStorage`. Confirmation emails are simulated and clearly presented as demo behavior.

```bash
cd event-management
npm install
npm install --prefix client
npm run client
```

Open **http://localhost:3000**. Use **Continue with demo account**, or:

- **Email:** `alex@example.com`
- **Password:** any password with at least 6 characters

The demo account has admin access. You can reset all browser data from **Profile → Reset demo data**.

### 2. Full-stack mode — React + Express + MongoDB

Requirements: **Node.js 20.19+ or 22 LTS**, a MongoDB database (MongoDB Atlas works well), and optionally an SMTP provider.

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

In `server/.env`, set at least:

```dotenv
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/gatherly
JWT_SECRET=replace-with-a-long-random-secret
CLIENT_URL=http://localhost:3000
```

In `client/.env`:

```dotenv
VITE_DEMO_MODE=false
VITE_API_URL=/api
```

Optionally seed three events, an admin and an attendee with QR tickets:

```bash
npm run seed
```

Seed accounts use the email addresses and `SEED_PASSWORD` configured in `server/.env`. Change the seed password before deploying. Seeding an existing database makes no changes unless you explicitly run `npm run seed -- --force`; **the force option replaces event and registration data**.

Start both applications:

```bash
npm run dev
```

- React: http://localhost:3000
- API: http://localhost:3001/api
- Health check: http://localhost:3001/api/health

If MongoDB is not configured, the API starts in a clearly reported **degraded mode** and returns HTTP 503 for database routes. The independent frontend demo remains usable.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run client` | Start only the Vite frontend |
| `npm run server` | Start Express with Node’s watch mode |
| `npm run dev` | Run frontend and API together |
| `npm run build` | Create the production React build in `client/dist` |
| `npm start` | Serve the production API and built frontend |
| `npm test` | Run MongoDB integration tests using a temporary in-memory database |
| `npm run seed` | Seed an empty database; add `-- --force` to replace demo data |
| `npm audit` | Check dependency advisories |

## Main API routes

### Authentication

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | Create an attendee account and return a JWT |
| POST | `/api/auth/login` | Public | Verify credentials and return a JWT |
| GET | `/api/auth/me` | Bearer token | Return the current profile |
| PUT | `/api/auth/profile` | Bearer token | Update name, email, location, bio or avatar |
| POST | `/api/auth/logout` | Bearer token | Stateless logout acknowledgement; client deletes token |

Every user can create an event. Creating a first event promotes an `attendee` to `organizer`; it never grants admin rights. Admin analytics remain admin-only.

### Events

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/api/events` | Public | List published events with `search`, `category`, `city`, `timeframe`, `price`, `sort`, `page`, `limit` |
| GET | `/api/events/mine/list` | Token | List owned events; admins receive all events including drafts |
| GET | `/api/events/:id` | Public | Get a published event |
| POST | `/api/events` | Token | Create an event and promote first-time organizers |
| PUT | `/api/events/:id` | Owner/admin | Edit an event without reducing capacity below existing bookings |
| DELETE | `/api/events/:id` | Owner/admin | Delete an event and its registrations |

### Registrations and tickets

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/registrations` | Token | Atomically book seats, create a QR ticket and send confirmation |
| GET | `/api/registrations/my` | Token | List the current user’s registrations |
| DELETE | `/api/registrations/:id` | Owner/admin | Cancel once and release seats |
| GET | `/api/registrations/verify/:ticketNumber` | Public ticket credential | Verify ticket status and event details |
| PATCH | `/api/registrations/:id/check-in` | Organizer owner/admin | Check in an attendee |
| GET | `/api/registrations/event/:eventId/attendees` | Organizer owner/admin | List event attendees |
| GET | `/api/registrations/event/:eventId/export` | Organizer owner/admin | Download a complete attendee CSV |
| GET | `/api/admin/stats` with `range=7`, `30` or `365` | Admin | Aggregate totals, categories, recent activity and UTC daily/monthly chart data |

## Booking integrity

The API is designed for the two most important booking race conditions:

1. **No overselling:** `registeredCount` is incremented with a conditional atomic `findOneAndUpdate`. The update succeeds only when `registeredCount + quantity <= capacity`.
2. **No duplicate active tickets:** a partial unique index on `activeKey` allows only one active ticket per user/event, even when simultaneous requests pass the initial duplicate check.

If QR generation or ticket creation fails, the seat increment is rolled back. Cancellation uses a compare-and-set status update and unsets `activeKey`, so two simultaneous cancellations cannot release the same seats twice and a later new registration is allowed. Checked-in tickets cannot be cancelled.

The integration suite runs these scenarios against a real temporary MongoDB instance, including concurrent final-seat requests, concurrent duplicate registrations and concurrent cancellation.

## Email and reminders

Nodemailer sends an HTML confirmation containing event details, ticket number and an embedded QR image. If SMTP is not configured or delivery fails, the booking remains valid and the API returns `emailSent: false`.

Configure:

```dotenv
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
EMAIL_FROM=Gatherly <no-reply@gatherly.app>
REMINDER_CRON=0 * * * *
```

The scheduler runs hourly by default and sends reminders 23–25 hours before an event, marking each registration after successful delivery. Reminder opt-outs are saved in the user’s `preferences` and honored by the scheduler; demo preferences are stored locally. Every event has an explicit IANA `timezone` (for example `Asia/Gaza` or `Europe/London`). The API calculates absolute `startAt`/`endAt` values for filtering, registration cutoffs, reminders and calendar exports, including daylight-saving transitions. Run one scheduler instance per environment to avoid duplicate reminder delivery across multiple application replicas.

## Production build and deployment

### Same service

```bash
npm install
npm install --prefix client
npm run build
npm start
```

Express serves `client/dist` and the API. Production startup requires `MONGODB_URI` and a `JWT_SECRET` containing at least 32 characters.

### Vercel frontend + Render/Railway backend

**Vercel**

- Root directory: `client`
- Framework: Vite
- Build command: `vite build`
- Output directory: `dist`
- Environment: `VITE_DEMO_MODE=false` and `VITE_API_URL=https://your-api-host/api`
- The included `client/vercel.json` rewrites application routes to `/index.html`, so direct event/ticket URLs work.

**Render or Railway**

- Build: `npm install && npm install --prefix client && npm run build`
- Start: `npm start`
- Set all server environment variables, especially `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL` and SMTP values.
- Set `CLIENT_URL` to the exact Vercel origin for CORS.
- Use MongoDB Atlas network access rules appropriate for the host; do not commit credentials.
- Monitor `/api/health`.

## Project structure

```text
event-management/
├── client/
│   ├── public/images/
│   └── src/
│       ├── components/       # Layout, cards, modals, QR tickets
│       ├── context/          # Shared demo/API application state
│       ├── data/             # Seed events and demo data
│       ├── pages/            # Discover, details, tickets, builder, admin, profile
│       ├── services/         # Fetch wrapper with bearer-token support
│       ├── styles/           # Design system and responsive layouts
│       └── utils/            # Dates, CSV, calendar and ticket helpers
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/           # JWT, roles, validation, body sanitizing
│   ├── models/               # User, Event, Registration relationships
│   ├── routes/
│   ├── tests/                # Real MongoDB integration tests
│   ├── utils/                # Email, QR reminders, seed and helpers
│   └── server.js
├── package.json
└── README.md
```

## Validation and security

- bcrypt password hashing with cost factor 12; passwords are excluded from queries and JSON by default
- Signed, expiring JWTs and fresh database role checks on protected routes
- Owner/admin authorization for event and attendee management
- `express-validator`, Mongoose validation and JSON operator-key sanitizing
- Helmet, CORS allowlisting, rate limits and safe error responses
- Escaped search regular expressions and HTML email content
- CSV formula-injection mitigation
- Atomic capacity and unique-ticket constraints enforced by MongoDB, not only by UI checks

Use HTTPS, a unique strong JWT secret, restricted database network access and a transactional email provider in production. Consider a JWT denylist/rotation strategy if immediate revocation is required; the included logout is intentionally stateless.

## Bonus scope

Included: digital tickets, QR generation and verification, manual check-in, calendar files, reminders, analytics, CSV export and responsive/PWA-friendly layouts.

Not enabled in this version: online payment capture, camera-based QR scanning, live streaming, AI recommendations, native push notifications, newsletter delivery and recurring-event rules. Notification switches other than event reminders are saved preferences, not separate active delivery pipelines. The venue panel provides a stylized map and an external Google Maps directions link rather than an embedded paid maps service.

## Verification

The project includes **11 automated tests**, all passing, covering:

- IANA timezone conversion and daylight-saving validation
- Real local-SMTP confirmation delivery with event details, ticket number and QR attachment
- 24-hour reminders, opt-out handling and duplicate-delivery prevention
- Authentication, validation, profile preferences and event permissions
- Final-seat, duplicate-ticket and cancellation concurrency
- QR verification, role-based check-in and CSV export
- Protected admin totals and 7-day, 30-day and 12-month aggregation

The React production build passes. A production-mode browser acceptance run using `VITE_DEMO_MODE=false`, a temporary real MongoDB instance and a local SMTP server also passed registration/login/logout, event create/edit/delete, search, booking, confirmation email, tickets, cancellation, profile persistence, admin check-in/statistics and CSV download. Desktop and 390px mobile layouts had no console errors or horizontal overflow.

These tests use isolated temporary services. A deployment still requires its own MongoDB Atlas and SMTP credentials and a final smoke test against those external services.

See [IMAGE_CREDITS.md](IMAGE_CREDITS.md) for demo image sources. Review image licenses before using the demo assets in a commercial deployment.
