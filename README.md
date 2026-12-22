# Ramat Essence Luxe — Online Fragrance Store & Admin Studio

**Smell Like Luxury. Feel Like Royalty.** · *Evoke the essence of uniqueness*

A single **Node.js + Express** application backed 100% by **PostgreSQL** (`pg` in production on Render, embedded **PGlite** locally and in tests), serving **two Vite + React 19 + Tailwind CSS v4 single-page apps** built into `dist/`:

| Entry | URL | Bundle | Purpose |
| --- | --- | --- | --- |
| Storefront (`index.html` -> `/src/main.tsx`) | `/`, `/shop`, `/product/:slug`, `/discovery`, `/reviews`, `/blog`, `/blog/:slug`, `/about`, `/contact`, `/delivery-returns`, `/privacy`, `/terms`, `/auth`, `/account`, `/checkout`, `/order-success`, `/payment/callback` | `dist/index.html` | Public online store for Nigeria (online-only, Naira `₦`) |
| Admin Studio (`admin.html` -> `/src/admin/admin-main.tsx`) | `/admin` (served `noindex, nofollow`) | `dist/admin.html` | Full store control panel backed by PostgreSQL |

There is **no Firebase / Firestore / `firebase-admin`**, no client-side product price authority, and no hard-coded runtime `PRODUCTS` array — every product, variant, price, stock count, order, review, blog post, subscriber, uploaded WebP photo and setting lives in PostgreSQL.

---

## Quick Start (Local)

Prerequisites: **Node.js 20.19+ (Node 22 recommended)** and `npm`.

```bash
npm ci --include=dev
npm run dev
```

- `npm run dev` starts Express (`node --watch server/index.js`) on port **3000** (or `PORT`).
- With no `DATABASE_URL` set, the app automatically runs on **embedded PGlite** (PostgreSQL in-process) and applies migrations (`db/migrations/001`–`003`) and seed data automatically.
- Default local admin (non-production only): **`admin@ramatessence.local`** / **`Admin12345!`** at **`http://localhost:3000/admin`**.
- To test the production build locally:
  ```bash
  npm run build
  npm start
  ```
  `npm run build` runs `vite build` (which compiles both `index.html` and `admin.html` into `dist/`). `npm start` runs `node server/index.js`, which serves `dist/` statically along with the API.

To run against a real local/remote PostgreSQL database instead of PGlite, set `DATABASE_URL=postgresql://...` (for scripts/tests you can force PGlite with `forcePglite: true`).

---

## Useful Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Watch-mode Express server on `0.0.0.0` |
| `npm run build` | Vite production build -> `dist/` (`index.html` + `admin.html` + hashed assets + `public/assets`) |
| `npm start` | Production server (`node server/index.js`) serving API + built `dist/` |
| `npm run typecheck` | `tsc --noEmit` across storefront and Admin Studio |
| `npm run check` | `typecheck` plus `node --check` syntax checks on server entry files |
| `npm test` | Full `node:test` integration suite using isolated PGlite databases (no external DB needed) |
| `npm run migrate` / `npm run seed` | Run migrations / idempotent seed against configured database |

---

## Payments (Configured & Honest)

Checkout is **open to guests** — nobody is forced to log in before buying. Only payment methods that are genuinely configured appear at checkout (`GET /api/config` -> `integrations`):

1. **WhatsApp Order** — Enabled when a WhatsApp number is saved in **Admin -> Store Settings -> WhatsApp & Contact** (seed default `2349066197997`). Placing the order reserves stock atomically in PostgreSQL and produces a pre-filled `wa.me` message with the order number, items, delivery fee and total.
2. **Bank Transfer + Receipt Upload** — Enabled **only** when `bankName`, `accountName` and `accountNumber` are ALL filled in **Admin -> Store Settings -> Payments & Bank**. Flow:
   - Guest places order (stock reserved atomically at checkout; prices always computed server-side from variant `price_kobo` and delivery zones/fees/free-shipping threshold from database settings — client-supplied prices are ignored).
   - Customer is shown the saved bank details and uploads a receipt image (`POST /api/orders/:orderNumber/receipt`). Express `sharp` converts it to optimized **WebP** stored in PostgreSQL `BYTEA` (`media_assets` with `kind='receipt'`, private — never public via `/media/:id`). Order payment status moves to `awaiting_verification`.
   - Admin sees the receipt in **Admin -> Orders & Receipts** (thumbnail + lightbox modal loaded with admin auth from `/api/admin/media/:id`).
   - Admin clicks **Verify Payment** (`PATCH /api/admin/orders/:id` with `paymentStatus: 'paid'` or `action: 'verify-payment'`). Stock is **not** deducted a second time (it was already decremented at checkout); an **invoice is auto-created**, `paymentStatus` becomes `'paid'`, and a confirmation email is attempted via Resend (honestly logged).
   - Cancelling/refunding restores stock **exactly once** (`stock_restored` flag + row locks inside a transaction).
3. **Paystack Online Card/Bank** — Enabled **only** when `PAYSTACK_SECRET_KEY` is set on the server **AND** a public key (`pk_...`) is saved in **Admin -> Store Settings -> Payments** or env `PAYSTACK_PUBLIC_KEY`/`PUBLIC_PAYSTACK_KEY`.
   - Checkout calls `POST /api/checkout` with `paymentMethod: 'paystack'`; server initializes the transaction with Paystack (amount = server-computed `totalNgn` in kobo, currency `NGN`, reference = order number) and returns `authorizationUrl` for secure hosted redirect.
   - Callback URL: `/payment/callback` (page calls `POST /api/payments/paystack/verify` which checks `status === 'success'`, `currency === 'NGN'` and exact kobo `amount` match before marking paid — idempotently).
   - **Webhook URL to set in your Paystack Dashboard**: `https://YOUR-RENDER-DOMAIN/api/payments/paystack/webhook` (`POST`, verifies `x-paystack-signature` HMAC-SHA512 over the **raw** request body before parsing, verifies currency & kobo amount, marks paid idempotently, never double-deducts stock).

---

## Reviews & Ratings (Real, Moderated, Starting at Zero)

- Products start with **0 reviews and no fake rating badges** — no `142 reviews` or unverified "Verified" tags.
- Customers can submit a review from a product page or `/reviews` (`POST /api/reviews`). Every review is stored with `status = 'pending'`.
- **Pending** reviews are hidden from the public storefront (`GET /api/products/:slug/reviews` and `/api/reviews` return only `approved` reviews with real counts/averages — or `0` / `null` when none exist).
- Admin approves/rejects/deletes reviews in **Admin -> Reviews** (or quick-approve in Overview).
- `verifiedPurchase` is true **only** when a matching paid order (`payment_status = 'paid'`) exists for that customer email / user (and product, when tied to a product).

---

## Email via Resend (100% Honest Reporting)

- `RESEND_API_KEY` enables sending through Resend's API (`https://api.resend.com/emails`), with `EMAIL_FROM` as sender (use a verified domain in production).
- Without `RESEND_API_KEY` (e.g. local development or before Render env vars are added), the app **never pretends an email was sent**: `sendOne` returns `{ ok: false, sent: false, status: 'skipped', ... }` and every attempt is recorded in `email_logs` with `status = 'skipped'`.
- In **Admin -> Newsletter & Email Center** you can:
  - See a clear warning banner while Resend is not configured vs a green "active" banner when it is.
  - Send a campaign to newsletter subscribers or past customers, or a one-off email to an individual — with New Arrival, Special Offer, Restock and Thank You templates, and preserved line breaks.
  - Manage newsletter subscribers (add, unsubscribe/resubscribe, delete).
  - View real email delivery logs (`sent`, `skipped` or `failed`, with error details).
- In **Customers & Inbox / Contact Inbox / Wholesale** and **Customers**, a one-click **Reply by Email** opens the composer pre-addressed with context.
- In **Invoices**, you can email an invoice PDF summary — response accurately reports sent vs not configured.

---

## Store Settings That Instantly Drive the Storefront

Everything in **Admin -> Store Settings** saves to `store_settings` in PostgreSQL (`PUT /api/admin/settings`) and immediately feeds `GET /api/config` on the storefront:

- **Brand & Hero**: name, tagline, slogan, hero headline & subtitle.
- **WhatsApp & Contact**: WhatsApp number (Nigerian `0...` numbers normalized to `234...` for `wa.me` links), support email(s), support hours.
- **Payments & Bank**: bank name, account name, account number (digits only), Paystack public key.
- **Delivery & Fees**: zones (name + fee in ₦ + id), free-shipping threshold (`freeShippingThresholdNgn`), delivery note. Checkout and cart preview use these exact rules (`computeDeliveryFee`). **No fixed DHL ETAs are invented** — zones/fees are admin-defined.
- **Social Links**: Instagram, TikTok, Facebook (`https://...` URLs or bare domains; leave Facebook blank to hide it in footer).
- **Policies & SEO**: return policy text, SEO page title & meta description (used in server-rendered HTML meta tags too).

---

## Clean URLs, Redirects, 404s & SEO

- **Clean URLs** everywhere (`/shop`, `/product/:slug`, `/blog/:slug`, `/admin`, etc.).
- **Legacy `.html` URLs** 301-redirect cleanly (`/index.html` -> `/`, `/shop.html` -> `/shop`, `/admin.html` -> `/admin`, `/product.html?id=...` -> `/product/:slug`, legacy `/blog/*.html` articles -> matching `/blog/:slug`, `/boutiques` -> `/about`).
- **Real 404 responses (never `index.html`)**:
  - Unknown `/api/*` paths -> **404 JSON** `{ "error": "This API endpoint does not exist." }`.
  - Missing files with extensions (`.js`, `.png`, `.css`, etc.), `/assets/*` misses, unknown `/media/:id` -> **404** (`Content-Type: text/plain`), never the SPA shell.
  - `/product/:slug` and `/blog/:slug` pages call the API and render a proper **Not Found** screen on 404 (unknown slugs never fall back to product #1).
- **Per-product OG tags & Product JSON-LD**: Express injects product-specific `<title>`, `meta description`, `og:title`, `og:description`, `og:image`, `og:url`, canonical link and schema.org `Product` JSON-LD (`priceCurrency: "NGN"`, `offers.price` from default variant, stock availability — `aggregateRating` omitted when there are 0 reviews) directly into `/product/:slug` HTML before sending it.
- **`/admin` is isolated**: served from `dist/admin.html` with `X-Robots-Tag: noindex, nofollow` and `<meta name="robots" content="noindex, nofollow, noarchive">`, separate from storefront JS.

---

## Architecture Overview

```
server/
  index.js            Entry point (binds 0.0.0.0, graceful shutdown)
  app.js              Express app factory + createAppContext (helmet CSP, raw-body Paystack webhook, auth/CORS/CSRF, routes, /media/:id, static dist/, redirects, OG JSON-LD)
  db.js               Database adapter: pg Pool when DATABASE_URL set (unless forced PGlite), else @electric-sql/pglite
  migrate.js          Runs db/migrations/*.sql once
  seed.js             Idempotent seed of categories/scent notes, starter products from seed/products.json, 4 journal posts, default settings, admin user
  settings.js         Settings defaults, sanitizer (PUT /api/admin/settings), getPublicConfig & integrations flags
  imageStore.js       sharp -> WebP -> Postgres BYTEA (product & receipt photos)
  orderService.js     placeOrder (row locks FOR UPDATE, stock decrement), markOrderPaid (idempotent), cancelOrder/refund (restore stock once), computeDeliveryFee
  invoices.js         Auto & manual invoices, print-ready HTML, invoice emails
  paystack.js         Paystack HTTP client (initialize / verify with injected paystackFetch for tests)
  email.js            Resend client (injected emailFetch for tests), honest sent/skipped/failed logging into email_logs
  auth.js             bcrypt + JWT auth (Bearer token + httpOnly session cookie), admin guard
  routes/             catalog.js, authRoutes.js, orders.js, admin.js
src/
  lib/                types.ts, api.ts, router.tsx (history API clean-URL router), pricing.ts, store.tsx (cart/context)
  components/         Header, Footer, CinematicHero, ProductCard, CartDrawer, Stars, Skeletons
  pages/              All storefront pages (Home, Shop, Product, Discovery, Reviews, Blog, BlogPost, About, Contact, Legal, Auth/Account/Reset, Checkout, OrderSuccess)
  admin/              admin-main.tsx (SPA shell, login gate, sidebar tabs), adminApi.ts, components/, tabs/
tests/                node:test integration suites (PGlite, ephemeral ports, mocked Resend/Paystack fetch)
db/migrations/        PostgreSQL SQL migrations (001 schema, 002 fixes, 003 platform/email/status extensions)
```

---

## Deploying to Render

`render.yaml` is pre-configured with **one** Web Service (`ramat-essence-luxe`) and **one** PostgreSQL database (`ramat-essence-db`), linked via `fromDatabase` `connectionString` into `DATABASE_URL`.

- **Build command**: `npm ci --include=dev && npm run build` (Vite/TypeScript/Tailwind/Fontsource are devDependencies so they must be installed during Render's build).
- **Start command**: `npm start` (`node server/index.js`, which serves `dist/` + API on `process.env.PORT`).

See **`DEPLOYMENT.md`** for step-by-step Render setup, required vs optional environment variables, Paystack webhook configuration, Resend domain verification and first admin sign-in.
