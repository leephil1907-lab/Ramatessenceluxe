# Ramat Essence Luxe

A responsive online fragrance store for Ramat Essence Luxe, using the existing brand logo and yellow, white and gold identity. The storefront uses Playfair Display for editorial headings and DM Sans for readable interface text.

## Live project

- Render service: https://ramat-essence-luxe-iilz.onrender.com
- Repository: https://github.com/leephil1907-lab/Ramatessenceluxe
- Runtime: Node.js + Express
- Database: Render PostgreSQL
- Payments: Paystack when configured, plus manual bank transfer with admin verification
- Customer contact: WhatsApp +234 906 619 7997; Kadriramat44@gmail.com

## Public pages

- `/` or `index.html` — homepage, signature hero carousel, bestsellers, scent families, brand story, gifting and social links
- `shop.html` — live catalogue, search, scent family, gender, price, size and sort filters
- `product.html?slug=...` — product details, gallery, notes, cart and WhatsApp order
- `gift-sets.html` — gifting options and custom gift enquiry
- `about.html` — brand story, mission and values
- `how-to-order.html` — ordering steps, payment guidance and FAQ
- `reviews.html` — genuine review collection page; no sample testimonials
- `contact.html` — WhatsApp-based contact form and contact methods
- `blog/` — three search-oriented fragrance articles
- `privacy.html`, `terms.html`, `delivery-returns.html` — customer policies
- `404.html` — branded not-found page
- `/private/admin.html` — private operations workspace
- `/api/health` — service/database health endpoint

## Product catalogue management

The live store catalogue is served by the PostgreSQL-backed API. Admin users can create and update real products through the private admin workspace. Product publication requires a verified brand, SKU, product image, size, price and fragrance notes.

`products.json` is an owner-facing data template only. It contains eight explicitly marked TODO records with no invented designer names or asserted scent notes. Do not import or publish these records as real products. Replace each TODO with verified data first.

Current product image recommendations:
- Product card: square or 4:5 portrait, ideally 1200 × 1500 px.
- Product detail primary image: 1600 × 2000 px portrait.
- Gallery: consistent 4:5 images, ideally 1200 × 1500 px.
- Homepage hero: 2400 × 1600 px landscape, WebP or AVIF, keep important bottle detail within the centre-safe area.
- Gift banner: 2400 × 1100 px landscape.
- Social tiles: 1080 × 1080 px.
Use compressed WebP/AVIF for the web, descriptive filenames and accurate alt text. The existing logo at `assets/logo.png` is preserved; do not recreate it as text or replace it with a generated mark.

## Change the WhatsApp number

Edit `assets/site-config.js`:

```js
contact: {
  email: "Kadriramat44@gmail.com",
  whatsapp: "2349066197997"
}
```

Use international digits only (country code, no plus sign or spaces). The site uses this setting for WhatsApp contact links. Check that the number is registered with WhatsApp Business before launch.

## Add or edit products

1. Sign in at `/private/admin.html` using the configured administrator account.
2. Add the real brand, product name, SKU, category, size in ml, price in kobo, fragrance notes, description, stock and image URL.
3. Use a persistent HTTPS image URL. Do not rely on the Render service filesystem for permanent image storage.
4. Verify spelling, product size, current price, stock and all product claims.
5. Publish only after verification. Do not use the TODO sample records as real inventory.
6. Check the product page, shop filters, cart and checkout after saving.

The backend currently stores one primary size and price per product record. Multi-size price variants require a corresponding database/API/admin extension before they can be managed as real variants; the JSON template includes a sizes array as the target catalogue format.

## Payments and delivery

- Paystack requires production public and secret keys configured in Render. Secrets must never be placed in browser JavaScript or committed to Git.
- Manual bank transfer remains pending until an administrator verifies the transfer in the admin workspace.
- Add bank details, supported delivery zones and exact delivery fees through the admin settings.
- Confirm delivery estimates by destination before publishing fixed promises. The public pages intentionally do not invent regional delivery times.
- Do not confirm an order as paid based only on a browser redirect.

## Analytics and cookie consent

The homepage includes a cookie consent prompt. Optional GA4 and Meta Pixel scripts are only loaded after acceptance and only when valid IDs are configured. Add the IDs in the public analytics configuration only after the relevant accounts are ready. Do not insert guessed IDs. Add Search Console verification through the admin/public configuration when the site is verified.

## Deploy on Render

The existing Render service is connected to this repository's `main` branch with automatic deploys enabled.

1. Push changes to `main`.
2. Open the Render service dashboard: https://dashboard.render.com/web/srv-dci0fuk0916s73eq5jvg
3. Confirm the latest commit is building and then becomes Live.
4. Check `/api/health`, homepage, shop, product page, contact links and checkout.
5. Confirm database connection and environment variables without exposing secret values.
6. Review logs for startup errors and browser console errors.

Do not create a second Render service or database unless intentionally migrating the current production environment.

## Deploy on cPanel

The current application uses Node.js, Express and PostgreSQL. A static-only cPanel upload is not sufficient for live login, admin, checkout and order persistence.

1. Confirm the cPanel host supports a Node.js application and a persistent PostgreSQL database.
2. Upload or clone the repository into the application directory.
3. Select the Node version required by `package.json` (Node 20 or newer).
4. Run `npm ci`.
5. Configure `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` and Paystack secrets in the host's environment settings.
6. Run `npm run migrate` once against the intended database.
7. Set the startup file to `server/index.js` or startup command to `npm start`.
8. Configure the domain document root / reverse proxy to the Node application and enable HTTPS.
9. Verify health, authentication, payments, admin permissions and order persistence before launch.

If the cPanel plan does not support Node and PostgreSQL, keep the live application on Render or move to a host that supports the complete backend. Uploading HTML files alone will not preserve the commerce features.

## Launch checklist

- [ ] Replace all eight product TODOs with verified catalogue data; publish through admin only.
- [ ] Add real product photography and gallery images.\n- [ ] Verify a Ramat Essence Luxe sender domain in Resend, then configure `RESEND_API_KEY` and `EMAIL_FROM` on Render.
- [ ] Confirm official business WhatsApp number and email.
- [ ] Add bank account details and verify transfer workflow.
- [ ] Configure Paystack production keys and test a low-value transaction.
- [ ] Configure supported delivery areas, fees and realistic delivery estimates.
- [ ] Add approved founder story and business policy wording.
- [ ] Add actual Instagram/Facebook URLs if the business uses them.
- [ ] Do not create a Google Business Profile for this online-only store. Verify the website in Search Console instead: https://search.google.com/search-console/
- [ ] Verify the live site in Google Search Console: https://search.google.com/search-console/
- [ ] Submit `https://ramat-essence-luxe-iilz.onrender.com/sitemap.xml`.
- [ ] Configure GA4 and Meta Pixel IDs and test consent accept/decline behaviour.
- [ ] Test keyboard navigation, mobile layouts, product search, cart, checkout and contact forms.
- [ ] Confirm all public product claims, reviews and imagery are genuine.

## Known implementation boundary

The existing database model supports one size/price per product. The owner-facing JSON template describes the requested multi-size structure, but true multi-size selection with per-size price changes still needs database, API and admin changes. Customer review content remains empty until genuine feedback is collected. A physical store address and map are not shown because no verified public address has been supplied.
