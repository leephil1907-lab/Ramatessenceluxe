(() => {
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => [...scope.querySelectorAll(selector)];
  const config = () => REL.getConfig();
  const logo = 'assets/logo.png';
  const icon = (name, size = 18, label = '') => window.REL_ICON ? window.REL_ICON(name, size, label) : '';
  const safeExternal = value => { try { const raw = String(value || '').trim(); if (!raw) return ''; const url = new URL(raw, location.href); return ['http:', 'https:'].includes(url.protocol) ? url.href : ''; } catch (_) { return ''; } };

  function renderHeader() {
    const root = $('[data-site-header]'); if (!root) return;
    const c = config();
    root.innerHTML = `<header class="header"><div class="container nav"><a class="brand" href="index.html" aria-label="${REL.escapeHtml(c.brand.name)} home"><img src="${logo}" alt="" width="500" height="500"><span class="brand-text"><span class="brand-name">${REL.escapeHtml(c.brand.name)}</span><span class="brand-sub">${REL.escapeHtml(c.brand.tagline)}</span></span></a><nav class="navlinks" aria-label="Primary navigation"><a href="index.html">Home</a><span class="nav-dropdown-wrap"><a href="shop.html" aria-haspopup="true">Shop</a><span class="nav-dropdown"><a href="shop.html?category=men">Men</a><a href="shop.html?category=women">Women</a><a href="shop.html?category=unisex">Unisex</a><a href="shop.html?category=gift-sets">Gift sets</a></span></span><a href="index.html#collections">Collections</a><a href="about.html">About</a><a href="gift-sets.html">Gifts</a><a href="how-to-order.html">How to order</a><a href="blog/">Journal</a><a href="contact.html">Contact</a></nav><div class="nav-actions"><button class="icon" type="button" data-search aria-label="Search products">${icon('search')}</button><a class="icon" href="account.html" aria-label="Open customer account">${icon('user')}</a><a class="icon wishlist-icon" href="wishlist.html" aria-label="Open wishlist">${icon('heart')}<span class="wishlist-count" aria-live="polite">0</span></a><button class="icon cart-icon" type="button" data-open-cart aria-label="Open shopping cart">${icon('cart')}<span class="cart-count" aria-live="polite">0</span></button><button class="icon menu" type="button" data-menu aria-label="Open menu" aria-expanded="false" aria-controls="mobile-navigation">${icon('menu')}</button></div></div><nav class="mobile-panel" id="mobile-navigation" data-mobile-panel aria-label="Mobile navigation"><button class="mobile-search-link" type="button" data-mobile-search>${icon('search',15)}<span>Search catalogue</span></button><a href="index.html">Home</a><a href="shop.html">Shop all</a><span class="mobile-category-label">Shop by collection</span><a href="shop.html?category=men">Men</a><a href="shop.html?category=women">Women</a><a href="shop.html?category=unisex">Unisex</a><a href="shop.html?category=gift-sets">Gift sets</a><a href="about.html">About</a><a href="gift-sets.html">Gift sets</a><a href="how-to-order.html">How to order</a><a href="reviews.html">Reviews</a><a href="blog/">Journal</a><a href="contact.html">Contact</a></nav></header>`;
    initHeaderActions();
  }

  function renderFooter() {
    const root = $('[data-site-footer]'); if (!root) return;
    const c = config();
    const email = c.contact?.email ? `<a class="footer-contact-link" href="mailto:${REL.escapeHtml(c.contact.email)}">${REL_ICON('email',15)}${REL.escapeHtml(c.contact.email)}</a>` : '';
    const waDigits = String(c.contact?.whatsapp || '').replace(/\D/g, '');
    const waInternational = waDigits.startsWith('0') ? `234${waDigits.slice(1)}` : waDigits;
    const wa = waDigits ? `<a class="footer-contact-link" href="https://wa.me/${waInternational}" target="_blank" rel="noopener" aria-label="Contact Ramat Essence Luxe on WhatsApp">${REL_ICON('whatsapp',15)}WhatsApp support</a>` : '';
    const contactBlock = email || wa ? `<div class="footer-contact">${email}${wa}</div>` : '';
    const socialItems = [['instagram','Instagram'],['facebook','Facebook'],['tiktok','TikTok']].map(([key,label]) => [key,label,safeExternal(c.social?.[key])]).filter(([, ,url]) => url).map(([key,label,url]) => `<a class="social-link" href="${REL.escapeHtml(url)}" target="_blank" rel="noopener" aria-label="Follow Ramat Essence Luxe on ${label}">${REL_ICON(key,16)}<span>${label}</span></a>`).join('');
    const socialBlock = socialItems ? `<div><h4>Follow</h4><div class="social-links">${socialItems}</div></div>` : '';
    root.innerHTML = `<footer class="footer"><div class="container footer-top"><div class="footer-brand"><div class="brand"><img src="${logo}" alt="${REL.escapeHtml(c.brand.name)} logo" width="500" height="500"><span class="brand-text"><span class="brand-name">${REL.escapeHtml(c.brand.name)}</span><span class="brand-sub" style="color:rgba(255,255,255,.5)">${REL.escapeHtml(c.brand.tagline)}</span></span></div><p>Original branded perfumes, curated for presence and delivered across supported locations in Nigeria.</p>${contactBlock}</div><div><h4>Explore</h4><div class="footer-links"><a href="shop.html">Shop all perfumes</a><a href="index.html#collections">Collections</a><a href="index.html#about">About the brand</a><a href="index.html#faq">FAQs</a></div></div><div><h4>Customer care</h4><div class="footer-links"><a href="wishlist.html">Wishlist</a><a href="checkout.html">Checkout</a><a href="privacy.html">Privacy</a><a href="terms.html">Terms</a><a href="delivery-returns.html">Delivery & returns</a></div></div>${socialBlock}<div><h4>Stay in the know</h4><p>Join the list for new arrivals and exclusive fragrance drops.</p><form data-newsletter><label class="sr-only" for="newsletter-email">Email address</label><div class="searchbox"><input id="newsletter-email" type="email" placeholder="Your email address" required><button class="add" type="submit">Join <span class="inline-icon">${icon('arrow-up-right',14)}</span></button></div><p class="micro" data-newsletter-status aria-live="polite"></p></form></div></div><div class="container footer-bottom"><span>© ${new Date().getFullYear()} ${REL.escapeHtml(c.brand.name)}. All rights reserved.</span><div><a href="privacy.html">Privacy</a><a href="terms.html">Terms</a><a href="returns.html">Returns</a></div></div></footer>`;
    const form = $('[data-newsletter]', root); form?.addEventListener('submit', event => { event.preventDefault(); $('[data-newsletter-status]', root).textContent = 'Thanks — your email has been captured for the next launch note.'; REL.track('newsletter_signup'); form.reset(); });
  }

  function renderCounts() { $$('.cart-count').forEach(element => element.textContent = REL.cartCount()); $$('.wishlist-count').forEach(element => element.textContent = REL.getWishlist().length); }
  function renderCart() {
    const drawer = $('[data-cart-drawer]'); if (!drawer) return;
    const cart = REL.getCart(); renderCounts();
    const list = $('[data-cart-list]', drawer); const empty = $('[data-cart-empty]', drawer); const subtotal = $('[data-cart-subtotal]', drawer); const checkout = $('[data-cart-checkout]', drawer);
    if (!cart.length) { empty.hidden = false; list.innerHTML = ''; } else { empty.hidden = true; list.innerHTML = cart.map(item => `<div class="cart-line"><img src="${REL.escapeHtml(item.image_url || 'assets/hero-perfume.jpg')}" alt=""><div><strong>${REL.escapeHtml(item.name)}</strong><small>${REL.escapeHtml(item.brand || '')}${item.size_ml ? ` · ${REL.escapeHtml(item.size_ml)} ml` : ''}</small><div class="cart-controls"><button type="button" data-cart-minus="${REL.escapeHtml(item.product_id)}" aria-label="Decrease quantity">${icon('minus',14)}</button><span>${item.quantity}</span><button type="button" data-cart-plus="${REL.escapeHtml(item.product_id)}" aria-label="Increase quantity">${icon('plus',14)}</button><button type="button" data-cart-remove="${REL.escapeHtml(item.product_id)}" class="micro" style="margin-left:auto;background:none;border:0;text-decoration:underline">Remove</button></div></div></div>`).join(''); }
    subtotal.textContent = REL.formatNaira(REL.cartSubtotal(), { minor: true }); checkout.disabled = !cart.length;
  }

  function showToast(message, type = 'info') { const element = $('[data-toast]'); if (!element) return; element.className = `toast show ${type}`; element.textContent = message; clearTimeout(window.__relToast); window.__relToast = setTimeout(() => element.classList.remove('show'), 2800); }
  function openCart() { closeOverlays(); $('[data-modal-backdrop]')?.classList.add('open'); $('[data-cart-drawer]')?.classList.add('open'); document.body.classList.add('locked'); renderCart(); }
  function closeOverlays() { $('[data-modal-backdrop]')?.classList.remove('open'); $('[data-cart-drawer]')?.classList.remove('open'); $('[data-quick-modal]')?.remove(); $('[data-search-panel]')?.remove(); document.body.classList.remove('locked'); }
  function animateCart() { $$('.cart-icon').forEach(button => { button.classList.remove('cart-bump'); requestAnimationFrame(() => button.classList.add('cart-bump')); }); }

  function openQuickView(product) {
    if (!product) return;
    closeOverlays();
    const notes = Array.isArray(product.notes) ? product.notes : String(product.notes || '').split(',').map(v => v.trim()).filter(Boolean);
    document.body.insertAdjacentHTML('beforeend', `<div class="quick-view-backdrop" data-quick-modal><div class="quick-view-modal" role="dialog" aria-modal="true" aria-labelledby="quick-view-title"><button class="icon quick-close" type="button" data-close-quick aria-label="Close quick view">${icon('close')}</button><div class="quick-view-image"><img src="${REL.escapeHtml(product.image_url || 'assets/hero-perfume.jpg')}" alt="${REL.escapeHtml(product.brand || '')} ${REL.escapeHtml(product.name)} perfume"></div><div class="quick-view-copy"><p class="eyebrow">${REL.escapeHtml(product.category || 'Perfume')}</p><h2 id="quick-view-title">${REL.escapeHtml(product.name)}</h2><p class="muted">${REL.escapeHtml(product.description || 'Original branded perfume with verified catalogue details.')}</p><div class="detail-price">${REL.formatNaira(product.price_kobo,{minor:true})}</div><div class="notes">${notes.map(note => `<span class="pill">${REL.escapeHtml(note)}</span>`).join('')}</div><div class="hero-actions"><button class="btn btn-yellow" type="button" data-add-product="${REL.escapeHtml(product.id)}">Add to cart <span class="inline-icon">${icon('plus',15)}</span></button><a class="btn btn-outline" href="product.html?id=${encodeURIComponent(product.slug || product.id)}">Full details <span class="inline-icon">${icon('arrow-up-right',14)}</span></a></div></div></div></div>`);
    const backdrop = $('[data-quick-modal]'); document.body.classList.add('locked'); backdrop.addEventListener('click', event => { if (event.target === backdrop || event.target.closest('[data-close-quick]')) closeOverlays(); });
  }

  function ensureOverlays() {
    if ($('[data-cart-drawer]')) return;
    document.body.insertAdjacentHTML('beforeend', `<div class="modal-backdrop" data-modal-backdrop></div><aside class="drawer" data-cart-drawer aria-labelledby="cart-title"><div class="drawer-head"><h2 id="cart-title">Your cart</h2><button class="icon" type="button" data-close-cart aria-label="Close cart">${icon('close')}</button></div><div class="drawer-body"><div data-cart-empty class="empty-catalog" style="padding:50px 20px"><h3>Your cart is empty</h3><p>Add an original branded perfume to begin.</p><a class="btn btn-yellow" href="shop.html">Browse perfumes</a></div><div class="cart-list" data-cart-list></div></div><div class="drawer-foot"><div class="totals"><div><span>Subtotal</span><strong data-cart-subtotal>₦0</strong></div></div><p class="micro">Delivery is calculated from your configured service area at checkout.</p><a class="btn btn-yellow" data-cart-checkout href="checkout.html">Continue to checkout <span class="inline-icon">${icon('arrow-up-right',14)}</span></a></div></aside><div class="toast" data-toast role="status" aria-live="polite"></div>`);
    $('[data-modal-backdrop]').addEventListener('click', closeOverlays); $('[data-close-cart]').addEventListener('click', closeOverlays); document.addEventListener('keydown', event => { if (event.key === 'Escape') closeOverlays(); });
    document.addEventListener('click', event => {
      const quick = event.target.closest('[data-quick-view]');
      if (quick && !quick.closest('.quick-view-modal')) { event.preventDefault(); const product = window.__REL_PRODUCTS?.find(item => item.id === quick.dataset.quickView || item.slug === quick.dataset.quickView); openQuickView(product); return; }
      const wishlist = event.target.closest('[data-wishlist]');
      if (wishlist) { event.preventDefault(); const active = REL.toggleWishlist(wishlist.dataset.wishlist); wishlist.classList.toggle('active', active); wishlist.setAttribute('aria-pressed', String(active)); wishlist.setAttribute('aria-label', active ? 'Remove from wishlist' : 'Add to wishlist'); renderCounts(); showToast(active ? 'Added to your wishlist.' : 'Removed from your wishlist.'); REL.track(active ? 'add_to_wishlist' : 'remove_from_wishlist', { item_id: wishlist.dataset.wishlist }); return; }
      const add = event.target.closest('[data-add-product]');
      if (add) { event.preventDefault(); const product = window.__REL_PRODUCTS?.find(item => item.id === add.dataset.addProduct || item.slug === add.dataset.addProduct); if (product) { if (add.disabled) return; add.disabled = true; add.classList.add('is-loading'); const original = add.innerHTML; add.innerHTML = '<span class="button-spinner" aria-hidden="true"></span> Adding…'; const quantityElement = add.dataset.quantityElement ? $(add.dataset.quantityElement) : null; const quantity = quantityElement ? Number(quantityElement.value || 1) : Number(add.dataset.quantity || 1); setTimeout(() => { REL.addToCart(product, quantity); renderCart(); animateCart(); showToast(`${product.name} added to your cart.`, 'success'); REL.track('add_to_cart', { item_id: product.id, item_name: product.name, value: REL.amountInNaira(product) * quantity, currency: 'NGN' }); add.disabled = false; add.classList.remove('is-loading'); add.innerHTML = `Added <span class="inline-icon">${icon('check',14)}</span>`; setTimeout(() => { add.innerHTML = original; }, 1300); }, 260); } return; }
      const plus = event.target.closest('[data-cart-plus]'); if (plus) { const item = REL.getCart().find(entry => entry.product_id === plus.dataset.cartPlus); if (item) REL.updateCartItem(item.product_id, item.quantity + 1); renderCart(); }
      const minus = event.target.closest('[data-cart-minus]'); if (minus) { const item = REL.getCart().find(entry => entry.product_id === minus.dataset.cartMinus); if (item) REL.updateCartItem(item.product_id, item.quantity - 1); renderCart(); }
      const remove = event.target.closest('[data-cart-remove]'); if (remove) { REL.removeFromCart(remove.dataset.cartRemove); renderCart(); showToast('Removed from your cart.'); }
    });
  }

  function initHeaderActions() {
    $('[data-open-cart]')?.addEventListener('click', openCart);
    $('[data-menu]')?.addEventListener('click', event => { const panel = $('[data-mobile-panel]'); const open = panel.classList.toggle('open'); event.currentTarget.setAttribute('aria-expanded', String(open)); });
    $$('.mobile-panel a').forEach(link => link.addEventListener('click', () => { $('[data-mobile-panel]')?.classList.remove('open'); $('[data-menu]')?.setAttribute('aria-expanded','false'); }));
    const openSearch = () => { $('[data-mobile-panel]')?.classList.remove('open'); $('[data-menu]')?.setAttribute('aria-expanded','false'); if ($('[data-search-panel]')) return; document.body.insertAdjacentHTML('beforeend', `<div class="search-panel" data-search-panel><div class="container"><div style="display:flex;justify-content:space-between;align-items:center;gap:20px;margin-bottom:28px"><p class="eyebrow" style="margin:0">Search the catalogue</p><button class="icon" type="button" data-close-search aria-label="Close search">${icon('close')}</button></div><div class="searchbox" style="max-width:760px">${icon('search',18)}<label class="sr-only" for="global-search">Search products</label><input id="global-search" type="search" placeholder="Search by brand, category or fragrance note" autofocus></div><p class="micro" style="margin-top:12px">Search results are refreshed from the live catalogue.</p></div></div>`); const panel = $('[data-search-panel]'); panel.style.cssText = 'position:fixed;inset:0 0 auto;z-index:96;padding:25px 0 35px;background:var(--white);box-shadow:0 20px 70px rgba(0,0,0,.15);transform:translateY(-10px);opacity:0;transition:.25s ease'; requestAnimationFrame(() => { panel.style.transform='none'; panel.style.opacity='1'; }); $('[data-close-search]').addEventListener('click', () => panel.remove()); $('#global-search').addEventListener('keydown', e => { if (e.key === 'Enter') window.location.href = `shop.html?q=${encodeURIComponent(e.target.value)}`; }); };
    $$('[data-search],[data-mobile-search]').forEach(button => button.addEventListener('click', openSearch));
  }

  function initPageTransitions() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.body.classList.add('page-ready');
    document.addEventListener('click', event => { const link = event.target.closest('a[href]'); if (!link || link.target || link.hasAttribute('download') || link.origin !== location.origin || link.href.includes('#') || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); document.body.classList.add('page-leaving'); setTimeout(() => { location.href = link.href; }, 210); });
  }

  function applyConfigMeta() {
    const c = config();
    if (c.seo?.title && document.title.includes('Ramat Essence Luxe')) document.title = c.seo.title;
    const description = document.querySelector('meta[name="description"]'); if (description && c.seo?.description) description.setAttribute('content', c.seo.description);
    const canonical = document.querySelector('link[rel="canonical"]'); if (canonical && c.siteUrl) canonical.href = `${c.siteUrl.replace(/\/$/, '')}${location.pathname === '/' ? '/' : location.pathname}`;
    if (c.analytics?.googleSearchConsoleVerification) { let meta = document.querySelector('meta[name="google-site-verification"]'); if (!meta) { meta = document.createElement('meta'); meta.name = 'google-site-verification'; document.head.appendChild(meta); } meta.content = c.analytics.googleSearchConsoleVerification; }
  }
  async function init() {
    /* Render navigation and the page shell immediately. Remote configuration refreshes in the background. */
    renderHeader(); renderFooter(); ensureOverlays(); renderCart(); initPageTransitions(); applyConfigMeta();
    await REL.loadPublicConfig().catch(() => {});
    applyConfigMeta(); renderHeader(); renderFooter(); renderCounts();
    REL.track('page_view', { page_path: location.pathname });
    const observer = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('show'); observer.unobserve(entry.target); } }), { threshold: .12 });
    $$('.reveal').forEach(element => observer.observe(element));
  }
  window.REL_LAYOUT = { init, renderCart, renderCounts, showToast, openCart, closeOverlays, openQuickView };
})();
