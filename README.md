# Ramat Essence Luxe commerce platform

A configuration-first multi-page ecommerce storefront for **Ramat Essence Luxe**, built around the confirmed online-only business model:

- Original branded perfumes only
- Delivery across administrator-defined supported areas in Nigeria
- Nigerian Naira pricing
- Paystack + manual bank-transfer checkout
- Supabase data, authentication, storage and Edge Functions
- Vercel-compatible static deployment
- Admin dashboard for catalog, inventory, orders, delivery, store settings, SEO and integrations

## Pages

- `/index.html` — branded storefront homepage
- `/shop.html` — live product catalog and category filters
- `/product.html?id=...` — product detail page
- `/checkout.html` — delivery and payment checkout
- `/order-success.html` — payment confirmation / bank-transfer evidence
- `/private/admin.html` — private, noindex operations workspace; not linked from the public storefront
- `/privacy.html`, `/terms.html`, `/returns.html` — policy templates that must be approved before launch
- `MASTER-DEVELOPMENT-SPECIFICATION.md` — implementation specification, including motion, loading, responsive and performance requirements
- `RESPONSIVE-AUDIT.md` — Chromium viewport and interaction audit across the required widths

## Preview locally

```bash
python3 -m http.server 4173 --bind 0.0.0.0
```

Open `http://localhost:4173`.

The site has an empty catalog by design because no verified product names, brands, prices, stock or notes were supplied. The configured support email is `Kadriramat44@gmail.com` and the confirmed WhatsApp number is `09066197997`. Do not publish invented product data.

## Supabase setup

1. Create or select a **dedicated** Supabase project for Ramat Essence Luxe. Do not use an unrelated existing project.
2. Run `supabase/migrations/0001_ramat_essence_luxe.sql`.
3. Enable Supabase email authentication.
4. Give the approved admin user `{"role":"admin"}` in `app_metadata`.
5. Deploy the functions in `supabase/functions/` (`create-order`, `paystack-initialize`, `paystack-verify`, `paystack-webhook`, `bank-transfer-evidence`, `verify-bank-transfer`, `paystack-refund`, `merchant-feed`).
6. Add Edge Function secrets:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `PAYSTACK_SECRET_KEY`
   - `SITE_URL`
   - optional `ALLOWED_ORIGIN`
7. Configure `supabase/config.toml` so public checkout, webhook and Merchant Center feed functions do not require a user JWT.
8. Add the Supabase URL and anon key to `assets/site-config.js` or through the deployment environment.

The browser only receives the Supabase anon key and Paystack public key. The Paystack secret and service-role key must never be shipped to the browser.

## Admin launch sequence

1. Confirm the configured support email and WhatsApp number.
2. Add Paystack public key and server-side secret.
3. Add official bank name, account name and account number.
4. Add supported delivery areas and exact NGN fees.
5. Upload original product photographs.
6. Add each product's exact brand, name, category, concentration, size, fragrance notes, NGN price, SKU and stock.
7. Publish products only after verification.
8. Add approved return/exchange wording and privacy / terms copy.
9. Add the assigned Vercel URL or purchased custom domain.
10. Add GA4, Google Ads, Search Console and Merchant Center IDs.
11. Configure the Merchant Center feed URL as `/functions/v1/merchant-feed` after deploying the function.

## Payment flows

- Paystack: order creation → server-side Paystack initialization → Paystack redirect → webhook and verification → paid order → stock decrement.
- Manual bank transfer: order creation → unique order number → account details + reference → evidence upload to private storage → admin verifies → paid order.
- Stock is not decremented from a browser action. The database function `finalize_paid_order` handles payment finalization and stock protection.

## Domain and Vercel

No custom domain is assumed. Deploy to the assigned Vercel URL first, set `SITE_URL` to it, then add the purchased domain later. Update the canonical / social metadata after the domain is confirmed.
