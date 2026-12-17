# Ramat Essence Luxe — Master Development Specification

## Product identity

- Brand: **RAMAT ESSENCE LUXE**
- Positioning: **Luxury fragrance store**
- Tagline: **Discover your signature. Define your presence.**
- Business model: Online-only perfume retail with delivery across supported Nigeria service areas.
- Catalogue: Original branded perfumes only.
- Currency: Nigerian Naira (NGN).
- Payments: Paystack and manual bank transfer.
- Domain: Not purchased; deploy to the assigned Render hostname first and support custom-domain migration later.
- Brand palette: White-dominant layout, champagne gold accents and yellow conversion buttons.
- Remaining launch data must remain configurable and must not be invented: domain, bank details, Paystack keys, products, prices, stock, photographs, delivery areas, fees, policies and Google IDs. Confirmed support email: Kadriramat44@gmail.com. WhatsApp contact is pending confirmation.

## Commerce requirements

- Product categories: men, women, unisex, luxury designer fragrances, Eau de Parfum, Eau de Toilette, gift sets and new arrivals.
- Each published product requires verified brand, name, price, size, concentration, fragrance notes, images, SKU and stock.
- Paystack flow: create order, initialise transaction server-side, verify payment, process webhook and record transaction history.
- Bank-transfer flow: create order reference, display configured bank details, accept evidence, retain a pending state and mark paid only after administrator verification.
- Customers can use cart, wishlist, customer account, checkout and order history.
- Admin tools are private and must not be linked from or rendered as part of the public storefront.
- Google Search Console, GA4, Google Ads and Merchant Center integrations must be configurable. Do not create an ineligible Google Business Profile for an online-only business.

## Public website structure

- Homepage / brand story
- Shop and category filters
- Product detail pages with Product structured data
- Wishlist
- Customer account and order history
- Checkout and payment confirmation
- Privacy, terms and returns pages
- No admin navigation in the public frontend

## Private operations

- Private admin workspace for products, inventory, delivery areas, orders, transfer verification, refunds, store settings, policies, SEO and marketing IDs.
- The Render web service, JWT authorization and PostgreSQL constraints protect private operations.
- Render Managed PostgreSQL is the persistent source of truth; schema changes are versioned under `db/migrations/` and applied idempotently at startup.
- Paystack secret and JWT/database credentials remain server-side as Render environment variables.
- Merchant Center feed is generated from published, in-stock catalogue data.

# 8. MOTION DESIGN, TRANSITIONS, LOADING EXPERIENCE AND PERFORMANCE

Create a dynamic, premium user experience throughout Ramat Essence Luxe. The website must never feel static, sluggish or unfinished. Motion must be elegant, purposeful, smooth and optimized for performance.

## A. Global motion system

Implement a consistent animation system across all pages:

1. Smooth page transitions between routes.
2. Elegant fade-in and upward movement when sections enter the viewport.
3. Staggered entrances for product cards and collection grids.
4. Subtle image zoom on product-card hover.
5. Smooth navigation dropdown transitions.
6. Animated shopping cart updates.
7. Button hover, press and loading interactions.
8. Smooth accordion transitions in FAQs.
9. Subtle floating ambient elements in selected hero sections.
10. Animated promotional banners where used.
11. Smooth modal and drawer entrances.
12. Scroll-triggered section reveals.
13. Smooth gallery image transitions.
14. Animated notification messages for cart, payment and order actions.

Use restrained motion. Avoid excessive bouncing, spinning, flashing, distracting particles or animations that interfere with shopping.

## B. Hero section animations

- Headline uses a smooth staggered reveal.
- Supporting text fades into view.
- CTA buttons enter with subtle upward motion.
- Perfume photography uses gentle ambient movement.
- Gold decorative elements move subtly.
- Background transitions remain smooth.
- Hero animations never delay the main shopping CTA.
- Critical hero imagery is preloaded and the page shell renders before remote data.

## C. Product interactions

- Smooth image transitions.
- Subtle hover elevation.
- Image zoom on desktop hover.
- Accessible quick-view modal.
- Animated wishlist interaction.
- Add-to-cart confirmation.
- Loading indicator while adding an item.
- Clear out-of-stock state.
- Smooth product gallery transitions.
- Mobile uses accessible tap interactions rather than hover-only behaviour.

## D. Navigation experience

Desktop navigation includes sticky navigation, clear category labels, dropdown collection links, search, customer account, wishlist and cart with live counts. Mobile navigation uses a compact header, visible logo, search, cart, large tap targets, grouped categories and a smooth drawer that closes after navigation.

Keep key shopping destinations within one or two interactions. Avoid overcrowded menus and unnecessary levels.

## E. Perfect loading skeleton system

Use content-sized skeletons for all data-dependent components:

- Homepage featured products and collections
- Product listing grids
- Product detail gallery and description
- Search results
- Shopping cart items
- Checkout order summary
- Customer account and order history
- Private admin analytics, product tables, customer records and transaction lists

Skeletons must prevent layout shifts, use restrained white/gold/ivory shimmer, and be replaced by useful empty, success or error states. Cached content should render immediately without an unnecessary skeleton.

## F. Speed and performance optimization

Implement code splitting where the deployment architecture supports it, lazy-loaded routes and media, responsive image sizes, WebP/AVIF support where practical, critical hero preloading, efficient caching, optimized PostgreSQL queries, compressed responses, deferred analytics, minimal unnecessary JavaScript and stable dimensions for media.

Use CSS transforms and opacity for animation. Avoid large animation libraries and excessive JavaScript scroll listeners. Honour `prefers-reduced-motion`.

## G. Performance targets

Aim for real-user Core Web Vitals of:

- LCP: 2.5 seconds or less
- INP: 200 milliseconds or less
- CLS: 0.1 or less
- Strong mobile Lighthouse performance, with 90+ where practical

Do not sacrifice checkout reliability, accessibility or product photography quality for artificial benchmark scores.

## H. Smart content loading

- Render navigation and essential page structure immediately.
- Cache product data where appropriate.
- Refresh stale catalogue data in the background.
- Use pagination or controlled product loading.
- Debounce search.
- Use optimistic cart updates with rollback on failure.
- Persist cart and wishlist state.
- Avoid duplicate API requests and unnecessary full-page reloads.
- Provide clear retry options for network failures.

## I. Microinteractions

Important user actions provide clear feedback: cart icon animation, immediate cart count updates, wishlist state changes, checkout progress, form validation, confirmed payment state, retryable failed-payment state, coupon feedback when coupons are enabled, search suggestions and copy confirmation when copy controls are added.

Never simulate successful payment or order completion before the backend confirms it.

## J. Final motion and performance audit

Test on Android, iPhone, tablet and desktop browsers, including slow mobile networks. Verify no horizontal overflow, unnecessary flashes, blank loading screens, layout shifts, navigation dead ends, delayed primary shopping actions, excessive CPU/memory use or inaccessible motion-dependent interaction. The final result should feel like a polished premium digital fragrance boutique: responsive, fluid, fast, elegant and effortless.

**Implementation priority:** navigation and perceived loading speed take priority over decorative animation. A customer should be able to open the website, find a perfume, view its price and add it to the cart without unnecessary waiting or complicated navigation.

# 9. MOBILE-FIRST RESPONSIVE SYSTEM

Ramat Essence Luxe must be designed mobile-first and remain usable from a 320px small mobile viewport through large desktop displays. Responsive behavior must be intentional rather than a set of emergency overrides.

## A. Required responsive ranges

Use and validate these ranges:

- 320–374px: small mobile
- 375–430px: standard and large mobile
- 431–767px: large mobile / compact tablet
- 768–1023px: tablet
- 1024–1439px: laptop and small desktop
- 1440–1919px: desktop
- 1920px and above: large desktop

The layout must fluidly interpolate within each range and must not rely on a fixed device width.

## B. Responsive behavior requirements

- Keep the logo, primary navigation, search, account, wishlist, cart and menu controls visible or reachable with large, labelled tap targets.
- Use a collapsible mobile navigation drawer with grouped categories, keyboard support, focus visibility and a close-after-navigation behavior.
- Keep product name, price, stock state and Add to Cart action discoverable without hover.
- Use responsive product grids, cards, galleries and image crops that preserve the product photograph without distortion.
- Stack checkout fields, payment choices, order summaries and confirmation content in a readable order on narrow screens.
- Keep customer account, wishlist, order history and empty/error states usable without horizontal page overflow.
- Make tables inside the private operations workspace horizontally scrollable when their columns cannot be meaningfully collapsed; never clip actions or data.
- Make the private operations sidebar collapsible on mobile and keep forms, cards, notices and action groups within the viewport.
- Preserve accessible names, focus states, contrast, keyboard operation and reduced-motion behavior at every width.
- Avoid fixed-width content, absolute-positioned controls that overlap text, clipped drawers, hidden primary actions, distorted media and accidental horizontal scrolling.

## C. Required viewport audit

Perform genuine browser viewport checks at 320, 375, 390, 430, 768, 1024, 1440 and 1920px for the homepage, shop, product detail/gallery, cart drawer, checkout, customer account, wishlist, order confirmation, navigation drawer and private operations workspace. Repeat representative checks on Android, iPhone, tablet and desktop browsers, including slow mobile network conditions.

Record and correct horizontal overflow, clipping, overlap, unreadable text, unreachable controls, broken focus order, distorted images, layout shifts and delayed primary actions before release. The responsive system must support the performance targets in section 8 without making checkout less reliable or accessible.
