# Ramat Essence Luxe commerce platform

A configuration-first online fragrance store for **Ramat Essence Luxe**, deployed as one Render web service with a persistent Render PostgreSQL database.

- Original branded perfumes only
- Delivery across configured supported areas in Nigeria
- Nigerian Naira pricing
- Paystack + manual bank-transfer checkout
- Render Node web service and Render Managed PostgreSQL
- JWT customer/admin authentication
- Persistent products, settings, users, orders, order items, payment events and bank-transfer evidence
- Responsive public storefront and protected operations workspace

## Pages and API

- `/index.html` — branded storefront homepage
- `/shop.html` — product catalogue and category filters
- `/product.html?id=...` — product detail page
- `/checkout.html` — delivery and payment checkout
- `/order-success.html` — payment confirmation / bank-transfer evidence
- `/account.html` — customer sign-in and order history
- `/wishlist.html` — saved products
- `/private/admin.html` — private operations workspace; not linked from the public storefront
- `/api/health` — Render service and PostgreSQL health check
- `/api/config` — public store configuration
- `/api/merchant-feed` — published-product feed for Merchant Center
- `MASTER-DEVELOPMENT-SPECIFICATION.md` — motion, loading, responsive and performance specification
- `RESPONSIVE-AUDIT.md` — Chromium viewport and interaction audit across the required widths

## Render deployment

The repository includes `render.yaml`, which defines:

1. A paid Starter Node web service named `ramat-essence-luxe`.
2. A paid managed PostgreSQL database named `ramat-essence-db` (`0.1c-256mb`), so the data does not expire after 30 days.
3. A private `DATABASE_URL` reference from the web service to the database.
4. A startup migration runner that applies `db/migrations/*.sql` exactly once.
5. A `/api/health` health check for Render.

Create the deployment from the Render Dashboard:

1. Push this repository to GitHub.
2. In Render, choose **New → Blueprint**.
3. Select `leephil1907-lab/Ramatessenceluxe` and the `main` branch.
4. Use the root `render.yaml` Blueprint.
5. Enter `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` when Render asks for them. Render generates `JWT_SECRET` automatically.
6. Use the correct administrator login email and a strong unique `ADMIN_PASSWORD`. Do not reuse a password from another service.
7. After Render assigns the service URL, set `SITE_URL` to that URL in the service environment if you want canonical URLs in the Merchant Center feed. The storefront and API are same-origin, so separate CORS configuration is not required.
8. Add `PUBLIC_PAYSTACK_KEY` and `PAYSTACK_SECRET_KEY` as Render environment variables only when the Paystack account is ready; checkout remains unavailable until then.

Do not put production secrets in Git, `assets/site-config.js`, HTML, or client-side JavaScript.

## PostgreSQL persistence

The database schema lives in `db/migrations/001_initial.sql`. It persists:

- Store settings and delivery zones
- Verified product catalogue, stock, prices and product metadata
- Customer/admin accounts and password hashes
- Orders, order items and order events
- Paystack references and payment states
- Manual bank-transfer evidence

The Render Managed PostgreSQL service is the source of truth. The Git repository contains migrations, not live customer data. Do not use the Render web-service filesystem as the database. Render database backups, retention and plan limits are controlled in the Render Dashboard.

Small admin-only image uploads can be saved as data URLs in PostgreSQL; production catalogue images should use persistent HTTPS image URLs or a dedicated object-storage service. Do not rely on the web-service filesystem for permanent media.

## Local preview and local PostgreSQL

For a frontend-only preview with no database:

```bash
python3 -m http.server 4173 --bind 0.0.0.0
```

The storefront detects that `/api/config` is unavailable and stays in safe preview mode. Live checkout and authentication remain locked.

For the actual Node service, provide a local PostgreSQL connection string:

```bash
cp .env.example .env
# edit DATABASE_URL, JWT_SECRET, ADMIN_EMAIL and ADMIN_PASSWORD
npm install
npm run migrate
npm start
```

The service listens on `PORT` (default `10000`) and binds to `0.0.0.0` for Render.

## Admin launch sequence

1. Set Render `ADMIN_EMAIL`, `ADMIN_PASSWORD` and `JWT_SECRET`.
2. Open `/private/admin.html` after the service is live and sign in.
3. Add official bank name, account name and account number.
4. Add supported delivery areas and exact NGN fees.
5. Upload original product photographs or provide persistent HTTPS image URLs.
6. Add each product's verified brand, name, category, concentration, size, fragrance notes, NGN price, SKU and stock.
7. Publish products only after verification.
8. Add approved return/exchange wording and privacy / terms copy.
9. Add the assigned Render URL to `SITE_URL` and the public store settings.
10. Add GA4, Google Ads, Search Console and Merchant Center IDs only when verified.

The admin route is not linked from customer-facing navigation. Store data operations require an admin JWT issued by the Render API.

## Payment flows

- Paystack: create order in PostgreSQL → server-side Paystack initialization → Paystack redirect → signed webhook / server verification → paid order → transaction-safe stock decrement.
- Manual bank transfer: create order → unique reference and configured bank details → evidence stored in PostgreSQL → admin verification → paid order → transaction-safe stock decrement.
- Payment secrets never reach the browser.
- Browser redirects alone never mark an order as paid.

## Domain

No custom domain is assumed. Use the assigned Render hostname first. Add a purchased custom domain later, then update `SITE_URL`, `FRONTEND_URL`, `CORS_ORIGIN` and public SEO/canonical settings.
