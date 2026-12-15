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
| `PATCH` | `/api/v1/users/me` | Bearer JWT | Update authenticated user's profile (`name`, `phone`, `avatar` via JSON or `multipart/form-data`) |
| `GET` | `/api/v1/users/:id` | Admin or Self (`Bearer` JWT) | Retrieve a single user by UUID |

### Uploads (`/api/v1/uploads`)

Uses Cloudinary (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`) with `multer` memory storage (max 5 MB, JPEG/PNG/WebP/GIF/AVIF).

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/uploads/image` | Bearer JWT | Upload single image (`image` field, optional `?folder=products\|categories\|avatars\|companies\|general`) |
| `POST` | `/api/v1/uploads/images` | Bearer JWT | Upload up to 5 images (`images` field, optional `?folder=...`) |
| `DELETE` | `/api/v1/uploads/image` | Bearer JWT | Delete an uploaded image from Cloudinary (`{ publicId }`) |
| `POST` | `/api/v1/uploads/resume` | Bearer JWT | Upload CV/Resume file (`resume` field, max 10 MB, PDF/DOC/DOCX) |
| `GET` | `/api/v1/uploads/resumes/:filename` | Public | Serve or download an uploaded CV/Resume file (`?download=1` for attachment) |

### Categories (`/api/v1/categories`)

Soft deletes set `is_deleted = TRUE` and `is_active = FALSE` (deleted categories are excluded from reads). `POST` and `PATCH` accept either JSON (`image` URL) or `multipart/form-data` (`image` file auto-uploaded to Cloudinary `nmart/categories`).

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/categories` | Public | Paginated list of non-deleted categories (`?page=1&limit=20&search=&parentId=&isActive=true`) |
| `GET` | `/api/v1/categories/:id` | Public | Retrieve a single non-deleted category by UUID |
| `POST` | `/api/v1/categories` | Admin (`Bearer` JWT) | Create a category (`title`, `image`, optional `slug`, `description`, `parentId`, `sortOrder`, `isActive`) |
| `PATCH` | `/api/v1/categories/:id` | Admin (`Bearer` JWT) | Partially update a category |
| `DELETE` | `/api/v1/categories/:id` | Admin (`Bearer` JWT) | Soft-delete a category (`is_deleted = TRUE`) |

### Products (`/api/v1/products`)

Both `'user'` (buyer/seller) and `'admin'` can create products (`created_by` is automatically set to the authenticated user's ID, and reads include joined `category` and `creator` objects). `POST` and `PATCH` accept either JSON or `multipart/form-data` (`image` + optional `images` auto-uploaded to Cloudinary `nmart/products`).

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/products` | Public | Filterable, searchable, sortable, paginated list (`?category=&minPrice=&maxPrice=&minRating=&brands=&productTypes=&availability=&featured=&flashDeal=&search=&sortBy=&page=&limit=`) |
| `GET` | `/api/v1/products/my` | Bearer JWT | Authenticated user's own products |
| `GET` | `/api/v1/products/manage` | Bearer JWT | Dashboard management list + stock stats (all products for `admin`, own products for `user`) |
| `GET` | `/api/v1/products/slug/:slug` | Public | Product details by slug + related products |
| `GET` | `/api/v1/products/:id` | Public | Product details by UUID + related products |
| `POST` | `/api/v1/products` | Bearer JWT (User or Admin) | Create a product (`created_by = req.user.id`) |
| `PATCH` | `/api/v1/products/:id` | Creator or Admin | Partially update a product (`isFeatured` / `isFlashDeal` restricted to Admin) |
| `DELETE` | `/api/v1/products/:id` | Creator or Admin | Soft-delete a product (`is_deleted = TRUE`) |
| `GET` | `/api/v1/products/:id/reviews` | Public | Paginated product reviews |
| `POST` | `/api/v1/products/:id/reviews` | Bearer JWT | Create or update user's review (recalculates product rating & review count atomically) |

### Cart (`/api/v1/cart`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/cart` | Bearer JWT | Retrieve authenticated user's cart items & subtotal summary |
| `POST` | `/api/v1/cart/items` | Bearer JWT | Add or merge product into cart with stock validation |
| `PATCH` | `/api/v1/cart/items/:id` | Bearer JWT | Update item quantity with stock validation |
| `DELETE` | `/api/v1/cart/items/:id` | Bearer JWT | Remove a single item from cart |
| `DELETE` | `/api/v1/cart` | Bearer JWT | Clear entire cart |

### Wishlist (`/api/v1/wishlist`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/wishlist` | Bearer JWT | Retrieve saved wishlist products and product IDs |
| `POST` | `/api/v1/wishlist/toggle/:productId` | Bearer JWT | Toggle product in wishlist |
| `DELETE` | `/api/v1/wishlist/:productId` | Bearer JWT | Remove product from wishlist |

### Shipping (`/api/v1/shipping`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/shipping/methods` | Public | List shipping methods (`free`, `regular`, `express`) |
| `GET` | `/api/v1/shipping/addresses` | Bearer JWT | List user's saved shipping addresses |
| `POST` | `/api/v1/shipping/addresses` | Bearer JWT | Save a shipping address (supports `isDefault`) |
| `DELETE` | `/api/v1/shipping/addresses/:id` | Bearer JWT | Delete a saved shipping address |

### Orders (`/api/v1/orders`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/orders/validate-coupon` | Public | Validate promo code (`SAVE60`, `BLACKFRIDAY`, `NCOM10`) |
| `POST` | `/api/v1/orders` | Bearer JWT | Transactional checkout: locks/decrements stock, creates order & items, clears cart |
| `GET` | `/api/v1/orders` | Bearer JWT | Paginated orders + stats (own orders for `user`, all orders for `admin`) |
| `GET` | `/api/v1/orders/:id` | Owner or Admin | Single order details with line items |
| `PATCH` | `/api/v1/orders/:id/status` | Admin (`Bearer` JWT) | Update order status (`pending`→`delivered`/`cancelled`, auto-restores stock on cancel) |

### Contact Messages (`/api/v1/contacts`)

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/contacts` | Public (Optional JWT) | Submit a contact/support message saved in PostgreSQL |
| `GET` | `/api/v1/contacts` | Admin (`Bearer` JWT) | Paginated inbox with status/search filters and counts |
| `GET` | `/api/v1/contacts/:id` | Admin (`Bearer` JWT) | Retrieve a single contact message |
| `PATCH` | `/api/v1/contacts/:id` | Admin (`Bearer` JWT) | Update message status (`new`, `read`, `replied`, `archived`) and `adminNote` |
| `DELETE` | `/api/v1/contacts/:id` | Admin (`Bearer` JWT) | Delete a contact message |

### Job Board (`/api/v1/jobs`)

Both `'user'` and `'admin'` can post jobs (`created_by` is automatically captured from JWT). Jobs automatically expire once `expires_at <= NOW()` (excluded from active public listing and blocked from receiving new applications). Login is mandatory to apply.

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/jobs` | Public (Optional JWT) | Filterable, searchable, sortable, paginated active jobs (`?q=&department=&workMode=&employmentType=&experienceLevel=&location=&minSalary=&maxSalary=&sortBy=&page=&limit=`) |
| `GET` | `/api/v1/jobs/my-posted` | Bearer JWT | Manage posted jobs + stats (`?scope=all` available for `admin`; filter `open\|expired\|closed\|draft`) |
| `GET` | `/api/v1/jobs/my-applications` | Bearer JWT | List jobs the authenticated user has applied to with live stage status |
| `GET` | `/api/v1/jobs/saved` | Bearer JWT | List user's bookmarked/saved jobs |
| `POST` | `/api/v1/jobs` | Bearer JWT (User or Admin) | Create a job posting (JSON or `multipart/form-data` with `companyLogo`) |
| `GET` | `/api/v1/jobs/:idOrSlug` | Public (Optional JWT) | Full job details by UUID or slug |
| `PATCH` | `/api/v1/jobs/:id` | Creator or Admin | Update job details, status, or extend `expiresAt` / `expiresInDays` |
| `DELETE` | `/api/v1/jobs/:id` | Creator or Admin | Delete a job posting |
| `POST` | `/api/v1/jobs/:id/save` | Bearer JWT | Toggle bookmark/save on a job |
| `POST` | `/api/v1/jobs/:id/apply` | Bearer JWT | Apply to an active job (JSON `resumeUrl` or `multipart/form-data` `resume` file upload) |
| `GET` | `/api/v1/jobs/:id/applications` | Creator or Admin | List applicants & full details for a job with stage stats/filters |
| `PATCH` | `/api/v1/jobs/:id/applications/:applicationId` | Creator or Admin | Update applicant stage (`pending\|reviewed\|shortlisted\|interview\|hired\|rejected`) & `reviewerNote` |

## Postman Collection

Import both files from `docs/postman/` into Postman:
- `docs/postman/nmart.postman_collection.json`
- `docs/postman/nmart.postman_environment.json`
