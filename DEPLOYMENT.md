# Deployment hand-off

## Vercel

This repository is a static multi-page site, so the first Vercel deployment can use:

- Framework preset: Other
- Build command: none
- Output directory: `.`
- Install command: none

Use the Vercel assigned URL as `SITE_URL` in Supabase Edge Function secrets. Add the custom domain only after it has been purchased and approved.

## Supabase

Run the migration, deploy the Edge Functions and configure the public browser values in `assets/site-config.js`:

```js
window.REL_CONFIG.supabaseUrl = "https://YOUR_PROJECT.supabase.co";
window.REL_CONFIG.supabaseAnonKey = "YOUR_ANON_KEY";
window.REL_CONFIG.supabaseFunctionsUrl = "https://YOUR_PROJECT.supabase.co/functions/v1";
```

Do not put `SUPABASE_SERVICE_ROLE_KEY` or `PAYSTACK_SECRET_KEY` in this file.

## Paystack webhook

Configure Paystack's charge-success webhook to call:

```text
https://YOUR_PROJECT.supabase.co/functions/v1/paystack-webhook
```

Set `PAYSTACK_SECRET_KEY` in Supabase secrets and use the same Paystack account as the public key configured in Admin.

## Merchant Center

After the products are published, submit:

```text
https://YOUR_PROJECT.supabase.co/functions/v1/merchant-feed
```

as the product feed URL. Confirm that every live product has a public HTTPS image URL and correct stock / price data.
