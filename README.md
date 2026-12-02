# NextMart Backend

Production-style Node.js + TypeScript + Express + PostgreSQL (`pg` raw SQL) backend with modular architecture, JWT access-token authentication, user management, and category CRUD.

## Tech Stack

- **Runtime:** Node.js (LTS, `>=20`)
- **Language:** TypeScript (`strict: true`)
- **Framework:** Express 5
- **Database:** PostgreSQL via `pg` connection `Pool` (parameterized raw SQL only, no ORM)
- **Validation & Config:** Zod + `dotenv` (loads `.env.local` first, falls back to `.env`)
- **Auth:** JWT access token (`jsonwebtoken`) + `bcrypt` password hashing
- **Security & Logging:** `helmet`, `cors`, `express-rate-limit`, `pino`
- **Tooling:** `tsx`, `tsc`, ESLint, Prettier

## Project Structure

```text
src/
├── config/
│   ├── env.ts                     # Zod-validated environment config (.env.local -> .env)
│   ├── db.ts                      # pg Pool, query/transaction helpers, health check
│   └── logger.ts                  # Pino logger with sensitive-field redaction
├── db/
│   ├── migrations/
│   │   ├── 001_init.sql                  # users table, email unique index, updated_at trigger
│   │   ├── 002_password_reset_tokens.sql # password_reset_tokens table + user_id index
│   │   └── 003_categories.sql            # categories table, partial unique indexes, trigger
│   └── migrate.ts                 # Transactional SQL migration runner
├── middlewares/
│   ├── auth.middleware.ts         # Bearer JWT verification (attaches req.user)
│   ├── role.middleware.ts         # Reusable role guard: requireRole('admin' | 'user')
│   ├── validate.middleware.ts     # Zod request validation (body, params, query)
│   ├── rateLimiter.middleware.ts  # Auth route rate limiting
│   ├── notFound.middleware.ts     # 404 handler
│   └── error.middleware.ts        # Centralized error handler (ApiError, Zod, pg error codes)
├── modules/
│   ├── auth/                      # Register, login, logout, me, forgot/reset password
│   ├── user/                      # Get all users (admin), get single user (admin/self)
│   └── category/                  # Category CRUD with soft delete (is_deleted)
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

2. **Create `.env.local` (or `.env`) from `.env.example`:**

   ```bash
   cp .env.example .env.local
   ```

   Update `DATABASE_URL` with your PostgreSQL connection string and set a strong `JWT_ACCESS_SECRET` (at least 32 characters).

3. **Run database migrations:**

   ```bash
   npm run migrate
   ```

4. **Start the development server:**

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

Migrations live as numbered plain SQL files in `src/db/migrations/`.

```bash
npm run migrate
```

The runner tracks applied files in `schema_migrations` and runs each pending migration inside a PostgreSQL transaction.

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

### Health Check

- **`GET /health`** — Verifies server status and PostgreSQL connectivity (`SELECT 1`). Returns `200` when connected or `503` if unreachable.

### Authentication (`/api/v1/auth`)

`password_hash` is never returned in any response. Password reset tokens are stored only as SHA-256 hashes.

| Method | Endpoint | Auth | Rate Limited | Description |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Yes | Register a new `'user'` account and return `{ user, accessToken }` |
| `POST` | `/api/v1/auth/login` | Public | Yes | Authenticate with `{ email, password }` and return `{ user, accessToken }` |
| `POST` | `/api/v1/auth/logout` | Bearer JWT | Yes | Stateless logout confirmation (client discards access token) |
| `GET` | `/api/v1/auth/me` | Bearer JWT | No | Return the currently authenticated active user `{ user }` |
| `POST` | `/api/v1/auth/forgot-password` | Public | Yes | Generate single-use password reset token (returns token in non-production; anti-enumeration `200`) |
| `POST` | `/api/v1/auth/reset-password` | Public | Yes | Verify reset token and update password atomically (`{ token, newPassword }`) |

### Users (`/api/v1/users`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/users` | Admin (`Bearer` JWT) | Paginated list of users (`?page=1&limit=20`), excludes `password_hash` |
| `GET` | `/api/v1/users/:id` | Admin or Self (`Bearer` JWT) | Retrieve a single user by UUID |

### Categories (`/api/v1/categories`)

Soft deletes set `is_deleted = TRUE` and `is_active = FALSE` (deleted categories are excluded from reads).

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/categories` | Public | Paginated list of non-deleted categories (`?page=1&limit=20&search=&parentId=&isActive=true`) |
| `GET` | `/api/v1/categories/:id` | Public | Retrieve a single non-deleted category by UUID |
| `POST` | `/api/v1/categories` | Admin (`Bearer` JWT) | Create a category (`title`, `image`, optional `slug`, `description`, `parentId`, `sortOrder`, `isActive`) |
| `PATCH` | `/api/v1/categories/:id` | Admin (`Bearer` JWT) | Partially update a category |
| `DELETE` | `/api/v1/categories/:id` | Admin (`Bearer` JWT) | Soft-delete a category (`is_deleted = TRUE`) |

## Postman Collection

Import both files from `docs/postman/` into Postman:
- `docs/postman/auth.postman_collection.json`
- `docs/postman/local.postman_environment.json`
