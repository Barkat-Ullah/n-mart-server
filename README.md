# NextMart Backend

Production-style Node.js + TypeScript + Express + PostgreSQL (`pg` raw SQL) backend with modular architecture and JWT access-token authentication.

## Tech Stack

- **Runtime:** Node.js (LTS, `>=20`)
- **Language:** TypeScript (`strict: true`)
- **Framework:** Express 5
- **Database:** PostgreSQL via `pg` connection `Pool` (parameterized raw SQL only, no ORM)
- **Validation & Config:** Zod + `dotenv`
- **Auth:** JWT access token (`jsonwebtoken`) + `bcrypt` password hashing
- **Security & Logging:** `helmet`, `cors`, `express-rate-limit`, `pino`
- **Tooling:** `tsx`, `tsc`, ESLint, Prettier

## Project Structure

```text
src/
├── config/
│   ├── env.ts                     # Zod-validated environment config
│   ├── db.ts                      # pg Pool, query/transaction helpers, health check
│   └── logger.ts                  # Pino logger with sensitive-field redaction
├── db/
│   ├── migrations/
│   │   └── 001_init.sql           # Initial schema (users table, email unique index, updated_at trigger)
│   └── migrate.ts                 # Transactional SQL migration runner
├── middlewares/
│   ├── auth.middleware.ts         # Bearer JWT verification (attaches req.user)
│   ├── role.middleware.ts         # Reusable role guard: requireRole('admin' | 'user')
│   ├── validate.middleware.ts     # Zod request validation (body, params, query)
│   ├── rateLimiter.middleware.ts  # Auth route rate limiting
│   ├── notFound.middleware.ts     # 404 handler
│   └── error.middleware.ts        # Centralized error handler (ApiError, Zod, pg error codes)
├── modules/
│   ├── user/                      # Minimal user data layer needed by auth
│   └── auth/                      # Routes, controller, service, schemas, types
├── types/
│   └── express.d.ts               # Express Request augmentation (req.user)
├── utils/
│   ├── ApiError.ts                # Custom operational error class
│   ├── asyncHandler.ts            # Express async handler wrapper
│   ├── jwt.ts                     # Access JWT sign & verify helpers
│   ├── pgErrors.ts                # PostgreSQL error code mapper (23505, 23503, etc.)
│   └── response.ts                # Standardized { success, message, data, meta? } helpers
├── app.ts                         # Express app configuration
└── server.ts                      # Server bootstrap + graceful shutdown
```

New features can be added as self-contained folders under `src/modules/<feature>/` and mounted in `src/app.ts` without modifying existing modules.

## Setup

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Create `.env` from `.env.example`:**

   ```bash
   cp .env.example .env
   ```

   Update `DATABASE_URL` with your PostgreSQL connection string and set a strong `JWT_ACCESS_SECRET` (at least 32 characters).

3. **Create the PostgreSQL database** (if it does not exist yet):

   ```bash
   createdb nextmart
   ```

4. **Run database migrations:**

   ```bash
   npm run migrate
   ```

5. **Start the development server:**

   ```bash
   npm run dev
   ```

## Scripts

| Script | Description |
| :--- | :--- |
| `npm run dev` | Run the server in watch mode using `tsx` |
| `npm run migrate` | Apply pending `.sql` migrations in `src/db/migrations/` |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm run start` | Run the compiled production build (`dist/server.js`) |
| `npm run typecheck` | Type-check without emitting files (`tsc --noEmit`) |
| `npm run lint` | Run ESLint across `src/` |
| `npm run lint:fix` | Auto-fix lint issues |
| `npm run format` | Format `src/**/*.ts` with Prettier |
| `npm run format:check` | Verify Prettier formatting |

## Running Migrations

Migrations live as numbered plain SQL files in `src/db/migrations/` (e.g., `001_init.sql`, `002_...sql`).

```bash
npm run migrate
```

The runner tracks applied files in a `schema_migrations` table and runs each pending migration inside a PostgreSQL transaction, so re-running `npm run migrate` safely skips already-applied files.

## API Overview

All responses share a consistent JSON envelope:

```json
{
  "success": true,
  "message": "...",
  "data": {},
  "meta": {}
}
```

(`meta` is included only when extra metadata such as validation errors is present.)

### Health Check

- **`GET /health`** — Verifies server status and PostgreSQL connectivity (`SELECT 1`). Returns `200` when connected or `503` if the database is unreachable.

### Authentication (`/api/v1/auth`)

`password_hash` is never returned in any response.

| Method | Endpoint | Auth | Rate Limited | Description |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Yes | Register a new `'user'` account and return `{ user, accessToken }` |
| `POST` | `/api/v1/auth/login` | Public | Yes | Authenticate with `{ email, password }` and return `{ user, accessToken }` |
| `POST` | `/api/v1/auth/logout` | Bearer JWT | Yes | Stateless logout confirmation (client discards access token) |
| `GET` | `/api/v1/auth/me` | Bearer JWT | No | Return the currently authenticated active user `{ user }` |

#### Example Requests

**Register:**

```bash
curl -X POST http://localhost:4000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Jane Doe","email":"jane@example.com","password":"password123"}'
```

**Login:**

```bash
curl -X POST http://localhost:4000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"jane@example.com","password":"password123"}'
```

**Get Current User:**

```bash
curl http://localhost:4000/api/v1/auth/me \
  -H "Authorization: Bearer <accessToken>"
```

### Role-Based Access Middleware

Future modules can protect routes by role using `requireAuth` and `requireRole`:

```ts
import { requireAuth } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';

router.delete('/:id', requireAuth, requireRole('admin'), controller.remove);
```

