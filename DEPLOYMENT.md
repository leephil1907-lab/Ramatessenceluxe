# Render deployment hand-off

## Architecture

Ramat Essence Luxe runs as a single Render Node web service:

- Express serves the existing HTML/CSS/JS storefront.
- `/api/*` provides the application API.
- Render Managed PostgreSQL stores catalogue, settings, authentication, orders, payment state and evidence.
- `db/migrations/001_initial.sql` is applied automatically during service startup.
- `render.yaml` wires the web service to the database through the private `DATABASE_URL` connection string.

The repository no longer depends on Supabase or Vercel for runtime operation.

## Create the Render Blueprint

1. Confirm the repository is pushed to `https://github.com/leephil1907-lab/Ramatessenceluxe`.
2. Open Render and choose **New → Blueprint**.
3. Connect the repository and choose the `main` branch.
4. Select the root `render.yaml` file.
5. Approve creation of the `ramat-essence-luxe` web service and `ramat-essence-db` PostgreSQL database.
6. Enter the secret values requested for `sync: false` variables. The Blueprint uses a paid `0.1c-256mb` PostgreSQL plan intentionally; Render free Postgres expires after 30 days and has no backups.
7. Wait for `/api/health` to report `{ "ok": true, "database": true }`.

The managed PostgreSQL database is persistent. The web service filesystem is not a permanent media store, so use persistent HTTPS media URLs for the catalogue.

## Required Render environment variables

```text
NODE_ENV=production
DATABASE_URL=<provided automatically by render.yaml>
JWT_SECRET=<long random secret>
ADMIN_EMAIL=<approved store admin email>
ADMIN_PASSWORD=<strong admin password>
SITE_URL=https://your-service.onrender.com
FRONTEND_URL=https://your-service.onrender.com
CORS_ORIGIN=https://your-service.onrender.com
PUBLIC_PAYSTACK_KEY=pk_live_...
PAYSTACK_SECRET_KEY=sk_live_...
```

`DATABASE_URL`, `JWT_SECRET`, `ADMIN_PASSWORD` and `PAYSTACK_SECRET_KEY` must never be committed. The browser receives only public catalogue/configuration data and never receives the Paystack secret or database credentials.

## Database migrations

Migrations are in `db/migrations/` and are tracked by the `schema_migrations` table. The startup process is idempotent: an already-applied migration is skipped.

For local migration testing:

```bash
export DATABASE_URL='postgresql://user:password@localhost:5432/ramatessenceluxe'
npm install
npm run migrate
```

## Paystack webhook

Configure the Paystack charge-success webhook to call:

```text
https://your-service.onrender.com/api/webhooks/paystack
```

The endpoint validates `x-paystack-signature` with `PAYSTACK_SECRET_KEY`, then finalizes payment and decrements stock inside a PostgreSQL transaction.

## Merchant Center

After verified products are published, submit:

```text
https://your-service.onrender.com/api/merchant-feed
```

Confirm that every live product has an HTTPS image URL, correct stock, NGN price, brand and product URL.

## Post-deployment checklist

- [ ] `/api/health` reports PostgreSQL healthy.
- [ ] Admin can sign in at `/private/admin.html`.
- [ ] Support email and WhatsApp number are correct.
- [ ] Bank details and delivery zones are configured.
- [ ] Verified products are published.
- [ ] Paystack public/secret keys are configured.
- [ ] Paystack webhook is configured.
- [ ] Manual transfer evidence is stored and verifiable.
- [ ] Customer signup/login and order history work.
- [ ] Render logs show no migration or database connection errors.
- [ ] Custom domain is added only after it is purchased and DNS is ready.
