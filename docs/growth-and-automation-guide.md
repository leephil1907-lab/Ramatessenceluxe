# Ramat Essence Luxe — Growth & Automation Guide

Round 8 upgrade notes: what is already automated on the website, and the
step-by-step setup for Google (Business Profile, Search Console, Ads) plus
the analytics IDs to add when you are ready.

> Rule used throughout: **nothing is invented.** Tracking stays OFF until you
> supply your real Meta Pixel ID and GA4 Measurement ID. Reviews shown on the
> site are only real customer screenshots.

---

## 1. What is already live and automated

| Feature | Where |
|---|---|
| Footer **"Join the Inner Circle"** email signup (Tribe-Culture-style capture) | Every page footer → posts to `/api/newsletter` |
| Automatic **welcome email** to new subscribers | `server/email.js` → `newsletterWelcomeEmail` |
| Signed **unsubscribe links** in every email | `server/routes/catalog.js` |
| Subscriber list + broadcast sending in Admin | Admin → Subscribers / Broadcast |
| Order confirmation emails (customer + admin) | Existing order flow |
| WhatsApp order buttons with pre-filled messages | Hero, starter pack, product pages, floating button |
| Free delivery from **₦120,000**, delivery fees/ETAs shown before checkout | Store settings (Admin-editable) |

## 2. Analytics events — wired and waiting for your IDs

The code already fires these events **as soon as IDs are added** — no further
development needed (`src/lib/analytics.ts`):

- `PageView` / `page_view` — every page
- `ViewContent` / `view_item` — product page views (with ₦ price)
- `AddToCart` / `add_to_cart` — when a customer adds to cart
- `InitiateCheckout` / `begin_checkout` — at checkout
- `Purchase` / `purchase` — confirmed orders (de-duplicated per order number)

**When you are READY:** create the accounts in §5–6, then paste the IDs in
**Admin → Settings → Tracking** (Meta Pixel ID + GA4 Measurement ID). Until
then both fields stay blank and the site loads **no** tracking scripts
(verified in QA: no `fbq`/`gtag` requests).

---

## 3. Google Business Profile — your storefront on Google & Maps

Your profile link `https://maps.app.goo.gl/wLdWUsgu3LgF5djXA?g_st=ac` is now
wired into the site (footer "Find us on Google Maps", footer trust row,
Contact page details + "Visit Us in Ibafo" card, and the site's JSON-LD).

Optimise it (business.google.com → your profile):

1. **Complete every field:** name "RAMAT ESSENCE LUXE", category *Perfume
   store*, address (Bankola Plaza, Ibafo), phone +234 906 619 7997, website
   URL = your live store URL, WhatsApp link as the main action.
2. **Hours:** set "Open 24 hours · Closed Sundays" exactly as displayed.
3. **Photos:** add your real product/bottle photos + storefront shot.
   Profiles with photos get far more calls and direction requests.
4. **Products tab:** add Velvet Dominion 30ml (₦28,000), the ₦15,000 starter
   pack (60ml = 20 × 3ml bottles), and your best sellers with prices.
5. **Reviews (the #1 ranking factor locally):**
   - After each delivery, WhatsApp one polite line: *"Please rate us on
     Google — it helps our small business grow: [your goo.gl link]"*.
   - Reply to **every** review within 24h (thank them; for a complaint,
     apologise and move the conversation to WhatsApp).
   - Never buy or fake reviews — Google penalises it.
6. **Posts:** publish 1–2 Google Posts per week (new stock, starter-pack
   offer, weekend delivery note). They appear on your profile and in Search.

## 4. Google Search Console — get found on Google

Your site already serves `/sitemap.xml` and `/robots.txt` (HTTP 200).

1. Go to search.google.com/search-console → **Add property** → URL prefix
   with your live domain.
2. Verify ownership (DNS TXT record at your registrar, or the HTML-tag
   method — ask your developer if unsure).
3. Left menu **Sitemaps** → submit `sitemap.xml`.
4. **Performance** tab (after a few days) shows which searches bring
   visitors; **Pages** tab shows which URLs Google has indexed.
5. Good queries to grow toward: "perfume oil wholesale Nigeria",
   "perfume oil 30ml Lagos price", "starter pack perfume business Nigeria".

## 5. Google Ads — step-by-step first campaign

Do this **after** §3–4 and after adding GA4 (§6), so you can measure sales.

1. Go to ads.google.com → create account (use the business Gmail) → set
   country **Nigeria**, currency **NGN**, timezone Africa/Lagos.
2. Add payment method (card) under Billing.
3. **Goal:** choose *Sales* → campaign type **Search** (best for buyers who
   are actively searching) — skip Display/Performance Max for campaign #1.
4. **Budget:** start ₦5,000–₦10,000/day for 2 weeks as a test. Pause losers,
   increase winners.
5. **Locations:** start with Lagos + Ogun (Ibafo) — or "Nigeria" if delivery
   coverage is the goal; bid higher on Lagos.
6. **Keywords (start small, exact intent):**
   - `perfume oil wholesale nigeria`
   - `wholesale perfume oils supplier`
   - `perfume oil 30ml price nigeria`
   - `buy perfume oil online nigeria`
7. **Ad copy:** headline = your real offer, e.g.
   *"Perfume Oils in Nigeria — Velvet Dominion 30ml ₦28,000"* →
   *"Starter Pack ₦15,000 · 60ml in 20×3ml Bottles"* →
   *"Free Delivery from ₦120,000 · Order on WhatsApp"*.
   Final URL → the matching product/category page, **not** just the home page.
8. **Conversions:** link GA4 (§6). The site already fires `purchase` and
   `begin_checkout`; in Ads → Goals, import the GA4 `purchase` event as the
   purchase conversion so Ads learns who actually buys.
9. Review daily for week 1: pause keywords with spend but no WhatsApp
   clicks/orders; raise budget 20% on anything profitable.

WhatsApp-led alternative: a **Performance Max / Search** campaign can also
send to `wa.me/2349066197997` — but website conversions measure better.

## 6. GA4 + Meta Pixel — add when READY (5 minutes each)

1. **GA4:** analytics.google.com → Admin → Create property "Ramat Essence
   Luxe" → country Nigeria → create Web data stream for your domain → copy
   the **Measurement ID** (looks like `G-XXXXXXXXXX`).
2. **Meta Pixel:** business.facebook.com → Events Manager → Create Pixel →
   name it "Ramat Essence Luxe" → copy the **Pixel ID** (numbers only).
3. **Paste both** in Admin → Settings → Tracking on the site. Events in §2
   start firing immediately — verify in GA4 *Reports → Realtime* and Meta
   *Events Manager → Test Events* (open your shop, view a product, add to
   cart).
4. With the Pixel live you can run **Instagram/Facebook ads** optimised for
   `Purchase`, and build retargeting audiences (e.g. everyone who viewed
   Velvet Dominion but didn't buy).

## 7. Instagram cadence (ties in with the site)

Account: **@ramatessenceluxe** (linked in header/footer/contact).

- 3–4 posts/week: bottle close-ups, starter-pack unboxing (20 × 3ml),
  delivery-day packing, scent-of-the-week.
- Reels do the reaching: 15–30s bottle-spray/layering clips.
- Stories: polls ("Oil or Spray?"), restock alerts, new-arrival teasers.
- Ask permission before reposting customer photos/reviews; genuine reviews
  only — same rule as the website.
- Add the shop URL + WhatsApp link in bio; pin the starter-pack post.

## 8. Email list growth

- The footer's **Join the Inner Circle** form is live on every page — share
  it via WhatsApp status and Instagram bio ("get restock alerts").
- New signups automatically receive the welcome email; send one broadcast a
  week or on restock/new-arrival days from Admin → Subscribers → Broadcast.
- Double opt-in style hygiene: the form validates the address, and every
  email carries a working unsubscribe link (keeps you out of spam folders).

---

*Site links added in Round 8: Google Business Profile
`https://maps.app.goo.gl/wLdWUsgu3LgF5djXA?g_st=ac` · Instagram
`https://www.instagram.com/ramatessenceluxe`. Safe to share both everywhere.*
