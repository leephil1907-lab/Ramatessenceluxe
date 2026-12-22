# Deploying Ramat Essence Luxe on Render

This app deploys as **one Node/Express web service** and **one PostgreSQL database**. Express serves both the built storefront (`dist/index.html`) and Admin Studio (`dist/admin.html`) along with `/api/*` on the same origin.

## 1. Blueprint / Service Layout (`render.yaml`)

`render.yaml` defines only:
- Web service: **`ramat-essence-luxe`**
  - `buildCommand: npm ci --include=dev && npm run build`
    - `--include=dev` is essential: Vite, TypeScript, Tailwind CSS, the Vite React plugin and Fontsource packages are in `devDependencies`, and `vite build` needs them at build time. Render sets `NODE_ENV=production`, which would otherwise omit devDependencies.
    - `npm run build` runs `vite build` and outputs `dist/` (both `index.html` and `admin.html` are declared as Rollup inputs in `vite.config.ts`).
  - `startCommand: npm start` -> `node server/index.js`
    - Express listens on `process.env.PORT` (Render injects this automatically) and binds `0.0.0.0`.
    - Static serving reads **only** `dist/` (`STATIC_DIR` override is optional).
  - `healthCheckPath: /api/health`
- Database: **`ramat-essence-db`** (PostgreSQL 16)
  - Wired into the web service via `DATABASE_URL` `fromDatabase` (`name: ramat-essence-db`, `property: connectionString`).
  - When `DATABASE_URL` is present, `server/db.js` uses the `pg` connection Pool (SSL enabled on Render Postgres URLs). PGlite is used automatically only when `DATABASE_URL` is absent or explicitly forced.

## 2. Environment Variables on Render

Set these in **Render Dashboard -> your service (`ramat-essence-luxe`) -> Environment** (or via Blueprint sync):

### Required

| Variable | How to set / purpose |
| --- | --- |
| `NODE_ENV` | `production` (already in `render.yaml`). |
| `DATABASE_URL` | Auto-populated by `render.yaml` `fromDatabase` from `ramat-essence-db` `connectionString`. Do not point local dev/tests at the live production DB. |
| `JWT_SECRET` | Must be a random string of **at least 32 characters**. `render.yaml` sets `generateValue: true` (note: Render Blueprints only generate this when first creating the service — if you already have a service with an empty `JWT_SECRET`, generate one with `openssl rand -hex 32` and paste it manually). The server **refuses to boot in production** if `JWT_SECRET` is missing/short. |
| `ADMIN_EMAIL` | Email address for your first admin login (e.g. `owner@yourdomain.com`). Used to create the initial admin account on first boot if no admin with that email exists yet. Changing it later updates/creates that admin — see note below. |
| `ADMIN_PASSWORD` | Strong password (at least 8 characters; 16+ recommended) for the initial admin. Set it before first deploy so you can sign in to `/admin` immediately. |
| `SITE_URL` | Your public storefront origin, e.g. `https://ramat-essence-luxe.onrender.com` (no trailing slash). Used in links inside transactional emails, canonical URLs and JSON-LD. (On Render, `RENDER_EXTERNAL_URL` is also used as a fallback automatically.) |

> **Admin seeding details:** On boot, `ensureSeed` (in `server/seed.js`) seeds default catalog/content/settings and creates (or promotes) an admin user from `ADMIN_EMAIL` + `ADMIN_PASSWORD` (`ON CONFLICT (email) DO UPDATE SET role = 'admin'` — it never overwrites `password_hash` for an already-existing user, so subsequent restarts do not reset a password you changed later). Because `ADMIN_EMAIL` and `ADMIN_PASSWORD` are `sync: false` in `render.yaml`, Render will prompt you to supply them on Blueprint setup — make sure they are set before the very first boot on a fresh database. (`Admin12345!` is only ever auto-created in non-production local databases.)

### Optional — Paystack (online card / bank payments)

| Variable | Purpose |
| --- | --- |
| `PAYSTACK_SECRET_KEY` | Your secret key (`sk_live_...` or `sk_test_...`). Keep it secret — **server env only**, never in Admin settings fields. |
| `PAYSTACK_PUBLIC_KEY` | Your public key (`pk_live_...` or `pk_test_...`). Alternatively `PUBLIC_PAYSTACK_KEY` works too, **or** enter the public key directly in **Admin -> Store Settings -> Payments & Bank -> Paystack Public Key** (saved to PostgreSQL). |

Paystack only appears at checkout when **both** the secret key on the server and the public key are present (`integrations.paystackEnabled === true` in `/api/config`).

**Paystack Webhook setup** (recommended alongside callback verification):
1. Log in to your **Paystack Dashboard** -> **Settings -> API Keys & Webhooks**.
2. Set **Test Webhook URL** (while testing) or **Live Webhook URL** to:
   ```
   https://YOUR-RENDER-SERVICE-NAME.onrender.com/api/payments/paystack/webhook
   ```
3. The endpoint verifies `x-paystack-signature` as `HMAC-SHA512(rawBody, PAYSTACK_SECRET_KEY)` using constant-time comparison before parsing JSON, checks `event === 'charge.success'`, currency `NGN`, and exact kobo `amount === order.total_kobo`, then marks the order paid **idempotently**. Invalid signatures get `401`; when `PAYSTACK_SECRET_KEY` is unset the endpoint returns `503`.

### Optional — Resend Email

| Variable | Purpose |
| --- | --- |
| `RESEND_API_KEY` | API key from [Resend](https://resend.com/api-keys) (`re_...`). |
| `EMAIL_FROM` | Verified sender string, e.g. `Ramat Essence Luxe <orders@yourdomain.com>` (domain must be verified in Resend). Also configurable via `RESEND_FROM_EMAIL`. |

- Until `RESEND_API_KEY` is added and the service redeploys, **no email is sent and nothing is faked**: the system marks email records as `skipped` in PostgreSQL `email_logs` and shows `ok: false` for direct composer sends. You will see an amber explanation banner in **Admin -> Newsletter & Email Center**.
- Once set, order confirmations, admin order alerts, password-reset links, review/contact workflows and newsletters/invoices all send through Resend and record real `sent` vs `failed` statuses in the admin Email Logs table.

### Bank Transfer Details (Database, not Env)

You do **not** put bank account numbers in Render env vars or code. Sign in to `/admin` -> **Store Settings -> Payments & Bank** and enter **Bank Name**, **Account Name** and **Account Number** (save). Bank transfer immediately becomes available at checkout with those exact details. WhatsApp checkout is controlled by **WhatsApp & Contact** -> WhatsApp Number.

## 3. After Deploy — Smoke Checklist

1. Visit `https://YOUR-APP.onrender.com/` — homepage loads with dark-gold hero and products from PostgreSQL.
2. Visit `/shop`, open a product (`/product/:slug`), view page source (`curl -s https://YOUR-APP.onrender.com/product/SLUG`) to confirm product `og:title` and `Product` JSON-LD are present in HTML.
3. Confirm `/admin.html` redirects (301) to `/admin` and `curl -sI https://YOUR-APP/admin` shows `x-robots-tag: noindex, nofollow`.
4. Confirm `/api/nonexistent` returns HTTP 404 with `application/json`, and `/assets/does-not-exist.png` returns 404 (not HTML).
5. Sign in at `/admin` with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
   - Set WhatsApp number (and optionally Bank Name / Account Name / Account Number).
   - Set Delivery zones/fees & free-shipping threshold (defaults: Lagos ₦4,500, Abuja & South-West ₦6,500, Other states ₦7,500, free delivery from ₦120,000 — adjust to your courier pricing).
   - Upload a new product photo in **Products** (converted by sharp to WebP and stored in PostgreSQL).
6. Place a guest test order on the storefront (no login required):
   - By **Bank transfer** (if bank details saved): upload a receipt image on the order status page -> confirm it appears in **Admin -> Orders & Receipts** -> click **Verify Payment** -> confirm order becomes `Paid`, invoice auto-created under **Invoices**, stock is not double-deducted.
   - By **WhatsApp**: verify it generates the correct `wa.me/<your-number>?text=...` link.

## 4. Backups & Persistence

All persistent data — products, variants/prices/stock, WebP product photos (`media_assets` BYTEA), bank transfer receipt images (`media_assets` BYTEA with `kind='receipt'`), orders/items/events, invoices, reviews, users/password hashes, newsletter subscribers, contact & wholesale messages, blog posts, and store settings — lives in PostgreSQL (`ramat-essence-db`). Container filesystem storage on Render is ephemeral by design; nothing important is written to the local disk.

## 5. Changing Env Vars

Changing settings in **Admin -> Store Settings** is instant (stored in PostgreSQL and fetched via `/api/config`, no redeploy needed).
Changing **environment variables** on Render (`JWT_SECRET`, `PAYSTACK_SECRET_KEY`, `RESEND_API_KEY`, etc.) triggers a service restart/redeploy on Render so the Node process picks them up cleanly.
