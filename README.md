# KK MONEY

Full-stack web app: user wallet (balance + frozen balance), Buy USDT (BEP20, min 50 USDT, rate ₹109/USDT), Sell USDT with UPI bind via admin-relayed OTP, Sell On/Off, admin panel (users, freeze, approve/fail buy & sell, UPI bind requests, OTP relay), Telegram support @kkmoneysupport, and a web download / install option.

Stack: React 19 + Vite + Tailwind v4 + tRPC + Drizzle ORM + PostgreSQL (Hono server).

## What's in this zip

```
app/                     the complete project
  client/                React SPA (pages, components, styles)
  server/                Hono API + tRPC routers + business logic (server/db.ts, server/routers.ts)
  server/_core/          platform SDK layer (auth, db, storage, trpc) — do not edit
  shared/                shared constants/types
  drizzle/schema.ts      database schema (Drizzle)
  drizzle/migrations/    SQL migrations (0000 … 0005) + meta journal
  scripts/               build-server.mjs, local-storage-server.mjs
  Dockerfile             production image
  package.json, pnpm-lock.yaml, pnpm-workspace.yaml, tsconfig.json, vite.config.ts, vitest.config.ts
  .env.example           environment template
README.md                this file
```

## Requirements

- Node.js >= 22.12
- pnpm 11 (`corepack enable` then `pnpm -v`)
- PostgreSQL 14+ (local Postgres, Neon, Supabase, etc.)

## 1. Install

```bash
cd app
pnpm install
```

## 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env`:

| Variable | Meaning |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string, e.g. `postgresql://user:pass@localhost:5432/kk_money` |
| `DB_DRIVER` | `tcp` (node-postgres pool — use this for local Postgres) or `http` (Neon serverless HTTP) |
| `DB_POOL_MAX` | max pool connections (default 5) |
| `JWT_SECRET` | random string, at least 16 chars in production (e.g. `openssl rand -hex 32`) |
| `AUTH_PROVIDER` | `local` (email/password accounts) |
| `APP_SLUG` | cookie name suffix, e.g. `kk-money` |
| `APP_STORAGE_PRESIGN_URL` | URL of the storage presign service (see step 4) |
| `APP_STORAGE_TOKEN` | shared token for the storage service |
| `PORT` | web port (default 3000) |
| `API_PORT` | API port in dev (default 3001) |
| `NODE_ENV` | `development` or `production` |

## 3. Create the database and run migrations

Create an empty database, then:

```bash
cd app
pnpm db:migrate
```

This applies every migration in `drizzle/migrations/` (tables: `users`, `files`, `profiles`, `buy_requests`, `sell_requests`, `upi_bind_requests`, `otp_requests`, `settings`).

If you prefer to inspect the SQL first, the files are plain SQL in `drizzle/migrations/`.

## 4. File storage (payment proof screenshots)

The app uploads payment-proof screenshots through a small presign service. On the Teamily platform this is provided automatically. For a self-hosted machine, a local stand-in is included:

```bash
cd app
APP_STORAGE_TOKEN=local-dev-token node scripts/local-storage-server.mjs
```

It listens on `http://localhost:4000` and stores files in `./local-storage`. In `.env` set:

```
APP_STORAGE_PRESIGN_URL=http://localhost:4000/presign
APP_STORAGE_TOKEN=local-dev-token
```

(For production, point these at any service implementing the same contract: `POST /presign` with `{op, path, contentType}` and `Authorization: Bearer <token>` returning `{url, path}`, plus PUT/GET on the returned URL.)

## 5. Run (development)

Two processes: the API (port 3001) and Vite (port 3000, proxies `/trpc`, `/app-storage`, `/api` to the API).

```bash
cd app
pnpm dev
```

Open http://localhost:3000

## 6. Run (production build)

```bash
cd app
pnpm build        # vite build -> dist/public ; esbuild -> dist/index.js
NODE_ENV=production pnpm start
```

The single Hono process serves the SPA and the API on `PORT` (default 3000). Set `NODE_ENV=production` and a strong `JWT_SECRET` (>= 16 chars) or the server refuses to start.

Docker:

```bash
docker build -t kk-money ./app
docker run -p 3000:3000 --env-file ./app/.env kk-money
```

## 7. First login / admin

- Open the app, enter an email + password (min 8 chars) on the single login/register form. A new email creates the account; an existing email logs in. No email verification is required.
- Admin email: **alommashud546@gmail.com**. Sign up with that email and the account is automatically promoted to admin (server-side role). The Admin tab appears only for admins; normal users get 403 from admin procedures.
- If the admin account already exists and you don't know the password, reset it in the database (bcrypt hash) or delete the row and sign up again with that email.

## 8. Business rules implemented

- **Buy USDT**: min 50 USDT, BEP20 address `0xdE891A7d47c00e2a1830fFe34bB0C443381eb731` with QR, screenshot upload + transaction hash, rate ₹109/USDT. Request goes to admin; admin Success credits INR balance (atomic, no double-credit), Fail marks it failed.
- **Sell USDT**: UPI bind with PhonePe / Navi / Mobikwik / Paytm Business / BharatPay Business, mobile + UPI ID, OTP request → admin sees the number and sends an OTP → user enters it → admin Success binds the UPI. Separate Sell UPI field. Sell On/Off only after bind. Admin places a sell order (amount shown in orange) which deducts balance; Success keeps it, Fail refunds it.
- **Admin panel**: all users with balances, freeze/release balance, buy requests, sell orders, UPI bind requests, OTP requests.
- **Support**: Telegram @kkmoneysupport.
- **Download**: install / Add-to-Home-Screen instructions on the My page.

## 9. Tests and checks

```bash
cd app
pnpm typecheck
pnpm test
```

## Notes

- No real blockchain verification and no real SMS OTP: deposit proof is approved by the admin, and the UPI-bind OTP is relayed through the admin, as specified.
- The app is a web app; "download" is the install / Add-to-Home-Screen flow, not a native APK.
- `.env` is git-ignored; never commit real secrets.
