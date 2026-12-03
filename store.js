// STORE — product grid, product details, shopping bag and PayFast checkout.
// Prices shown here are for display only: the server re-reads prices from the database
// at checkout, so they can't be tampered with in the browser.
(function () {
  'use strict';

  const CART_KEY = 'wiw_cart_v1';
  const MAX_QTY = 20;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => { n = Number(n) || 0; return 'R' + (Number.isInteger(n) ? n : n.toFixed(2)); };

  let products = [];
  let cart = loadCart();
  let shippingFee = 80;

  function loadCart() {
    try {
      const c = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      return Array.isArray(c) ? c.filter(i => i && i.id && i.qty > 0) : [];
    } catch (e) { return []; }
  }
  function saveCart() { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {} }

  const grid = $('#productGrid');
  const productModal = $('#productModal');
  const productBody = $('#productModalBody');
  const drawer = $('#cartDrawer');
  const overlay = $('#cartOverlay');
  const cartItemsEl = $('#cartItems');
  const cartFoot = $('#cartFoot');
  const checkoutModal = $('#checkoutModal');
  const checkoutForm = $('#checkoutForm');

  const byId = (id) => products.find(p => p.id === id);
  const maxFor = (p) => Math.max(0, Math.min(MAX_QTY, p.stock));

  /* ---------- helpers ---------- */
  function imageHtml(p, cls) {
    if (p.image_url) return `<img src="${esc(p.image_url)}" alt="${esc(p.name)}" class="${cls || ''}" loading="lazy" decoding="async">`;
    return `<div class="product-ph ${cls || ''}" aria-hidden="true"><svg viewBox="0 0 48 48" width="56" height="56"><use href="#ic-bloom"/></svg></div>`;
  }
  let toastTimer;
  function toast(msg) {
    let t = $('#wivToast');
    if (!t) { t = document.createElement('div'); t.id = 'wivToast'; t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  /* ---------- product grid ---------- */
  function renderGrid() {
    if (!products.length) {
      grid.innerHTML = '<p class="store-status">Our products are coming soon. Check back shortly.</p>';
      return;
    }
    grid.innerHTML = products.map(p => {
      const out = p.stock <= 0;
      return `
      <article class="product-card" data-id="${esc(p.id)}">
        <button type="button" class="product-media" data-open aria-label="View details for ${esc(p.name)}">
          ${imageHtml(p)}
          ${out ? '<span class="badge-out">Sold out</span>' : (p.stock <= 5 ? `<span class="badge-low">Only ${p.stock} left</span>` : '')}
        </button>
        <div class="product-info">
          <h3 class="product-name"><button type="button" data-open>${esc(p.name)}</button></h3>
          <p class="product-short">${esc(p.short_description || '')}</p>
          <div class="product-price">${money(p.price)}</div>
          <div class="product-actions">
            <div class="qty" data-qty="1">
              <button type="button" data-dec aria-label="Decrease quantity"${out ? ' disabled' : ''}>−</button>
              <span class="qty-val" aria-live="polite">1</span>
              <button type="button" data-inc aria-label="Increase quantity"${out ? ' disabled' : ''}>+</button>
            </div>
            <button type="button" class="btn btn-primary btn-sm" data-add${out ? ' disabled' : ''}>${out ? 'Sold out' : 'Add to bag'}</button>
          </div>
        </div>
      </article>`;
    }).join('');
  }

  function stepQty(box, delta, p) {
    const val = box.querySelector('.qty-val');
    let n = parseInt(val.textContent, 10) || 1;
    n = Math.min(maxFor(p) || 1, Math.max(1, n + delta));
    val.textContent = n;
    return n;
  }

  grid.addEventListener('click', (e) => {
    const card = e.target.closest('.product-card');
    if (!card) return;
    const p = byId(card.dataset.id);
    if (!p) return;
    if (e.target.closest('[data-open]')) return openProduct(p.id);
    if (e.target.closest('[data-dec]')) return stepQty(card.querySelector('.qty'), -1, p);
    if (e.target.closest('[data-inc]')) return stepQty(card.querySelector('.qty'), 1, p);
    if (e.target.closest('[data-add]')) {
      const n = parseInt(card.querySelector('.qty-val').textContent, 10) || 1;
      addToCart(p.id, n);
      card.querySelector('.qty-val').textContent = '1';
    }
  });

  /* ---------- product details ---------- */
  function openProduct(id) {
    const p = byId(id);
    if (!p) return;
    const out = p.stock <= 0;
    const details = (p.details || '').split('\n').map(l => l.trim()).filter(Boolean);
    productBody.innerHTML = `
      <div class="pm-grid">
        <div class="pm-media">${imageHtml(p)}</div>
        <div class="pm-info" data-id="${esc(p.id)}">
          <div class="eyebrow">${esc(p.category || 'Spa Essentials')}</div>
          <h3 class="serif-heading">${esc(p.name)}</h3>
          <div class="product-price lg">${money(p.price)}</div>
          <p class="pm-desc">${esc(p.description || p.short_description || '')}</p>
          ${details.length ? `<ul class="pm-details">${details.map(d => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}
          <p class="stock-line ${out ? 'out' : ''}">${out ? 'Currently sold out' : (p.stock <= 5 ? `Only ${p.stock} left in stock` : 'In stock')}</p>
          <div class="product-actions">
            <div class="qty" data-qty="1">
              <button type="button" data-dec aria-label="Decrease quantity"${out ? ' disabled' : ''}>−</button>
              <span class="qty-val">1</span>
              <button type="button" data-inc aria-label="Increase quantity"${out ? ' disabled' : ''}>+</button>
            </div>
            <button type="button" class="btn btn-primary" data-add${out ? ' disabled' : ''}>${out ? 'Sold out' : 'Add to bag'}</button>
          </div>
        </div>
      </div>`;
    openModal(productModal);
  }

  productBody.addEventListener('click', (e) => {
    const info = e.target.closest('.pm-info');
    if (!info) return;
    const p = byId(info.dataset.id);
    if (!p) return;
    if (e.target.closest('[data-dec]')) return stepQty(info.querySelector('.qty'), -1, p);
    if (e.target.closest('[data-inc]')) return stepQty(info.querySelector('.qty'), 1, p);
    if (e.target.closest('[data-add]')) {
      const n = parseInt(info.querySelector('.qty-val').textContent, 10) || 1;
      addToCart(p.id, n);
      closeModal(productModal);
      openDrawer();
    }
  });

  /* ---------- modals ---------- */
  function openModal(m) { m.classList.add('open'); lockScroll(); }
  function closeModal(m) { m.classList.remove('open'); unlockScroll(); }
  [productModal, checkoutModal].forEach(m => {
    m.addEventListener('click', (e) => {
      if (e.target === m || e.target.closest('[data-close]')) closeModal(m);
    });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (checkoutModal.classList.contains('open')) closeModal(checkoutModal);
    else if (productModal.classList.contains('open')) closeModal(productModal);
    else if (drawer.classList.contains('open')) closeDrawer();
  });

  /* ---------- cart ---------- */
  function cartLines() {
    return cart.map(i => ({ item: i, p: byId(i.id) })).filter(l => l.p);
  }
  function subtotal() { return cartLines().reduce((s, l) => s + l.p.price * l.item.qty, 0); }

  function addToCart(id, qty) {
    const p = byId(id);
    if (!p || p.stock <= 0) return;
    const existing = cart.find(i => i.id === id);
    const cap = maxFor(p);
    if (existing) existing.qty = Math.min(cap, existing.qty + qty);
    else cart.push({ id, qty: Math.min(cap, qty) });
    saveCart(); renderCart();
    toast(`${p.name} added to your bag`);
    const c = $('#cartCount'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
  }

  function renderCart() {
    const lines = cartLines();
    const count = lines.reduce((s, l) => s + l.item.qty, 0);
    const badge = $('#cartCount');
    badge.textContent = count;
    badge.classList.toggle('zero', count === 0);

    if (!lines.length) {
      cartItemsEl.innerHTML = '<div class="cart-empty"><svg viewBox="0 0 48 48" width="44" height="44"><use href="#ic-drop"/></svg><p>Your bag is empty.</p><a href="#store" class="btn btn-outline btn-sm" id="cartBrowse">Browse the store</a></div>';
      cartFoot.hidden = true;
      return;
    }
    cartFoot.hidden = false;
    cartItemsEl.innerHTML = lines.map(({ item, p }) => `
      <div class="cart-line" data-id="${esc(p.id)}">
        <div class="cart-thumb">${imageHtml(p)}</div>
        <div class="cart-meta">
          <div class="cart-name">${esc(p.name)}</div>
          <div class="cart-price">${money(p.price)}</div>
          <div class="qty small">
            <button type="button" data-dec aria-label="Decrease quantity">−</button>
            <span class="qty-val">${item.qty}</span>
            <button type="button" data-inc aria-label="Increase quantity">+</button>
          </div>
        </div>
        <div class="cart-right">
          <strong>${money(p.price * item.qty)}</strong>
          <button type="button" class="link-btn" data-remove>Remove</button>
        </div>
      </div>`).join('');
    $('#cartSubtotal').textContent = money(subtotal());
  }

  cartItemsEl.addEventListener('click', (e) => {
    if (e.target.id === 'cartBrowse') { closeDrawer(); return; }
    const line = e.target.closest('.cart-line');
    if (!line) return;
    const entry = cart.find(i => i.id === line.dataset.id);
    const p = byId(line.dataset.id);
    if (!entry || !p) return;
    if (e.target.closest('[data-inc]')) entry.qty = Math.min(maxFor(p), entry.qty + 1);
    else if (e.target.closest('[data-dec]')) entry.qty = Math.max(1, entry.qty - 1);
    else if (e.target.closest('[data-remove]')) cart = cart.filter(i => i.id !== entry.id);
    else return;
    saveCart(); renderCart();
  });

  function openDrawer() {
    drawer.classList.add('open'); overlay.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false'); lockScroll();
  }
  function closeDrawer() {
    drawer.classList.remove('open'); overlay.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true'); unlockScroll();
  }
  $('#cartBtn').addEventListener('click', () => (drawer.classList.contains('open') ? closeDrawer() : openDrawer()));
  $('#cartClose').addEventListener('click', closeDrawer);
  overlay.addEventListener('click', closeDrawer);

  /* ---------- checkout ---------- */
  function deliveryMethod() { return checkoutForm.elements.delivery.value; }

  function renderSummary() {
    const sub = subtotal();
    const ship = deliveryMethod() === 'delivery' ? shippingFee : 0;
    $('#checkoutSummary').innerHTML = `
      ${cartLines().map(({ item, p }) => `<div class="sum-row small"><span>${esc(p.name)} × ${item.qty}</span><span>${money(p.price * item.qty)}</span></div>`).join('')}
      <div class="sum-row"><span>Subtotal</span><span>${money(sub)}</span></div>
      <div class="sum-row"><span>${ship ? 'Delivery' : 'Collection'}</span><span>${ship ? money(ship) : 'Free'}</span></div>
      <div class="sum-row total"><span>Total</span><strong>${money(sub + ship)}</strong></div>`;
  }

  $('#cartCheckoutBtn').addEventListener('click', () => {
    if (!cartLines().length) return;
    closeDrawer();
    $('#shipFeeLabel').textContent = money(shippingFee);
    $('#checkoutError').textContent = '';
    renderSummary();
    openModal(checkoutModal);
  });

  checkoutForm.addEventListener('change', (e) => {
    if (e.target.name === 'delivery') {
      $('#addressField').hidden = deliveryMethod() !== 'delivery';
      renderSummary();
    }
  });

  checkoutForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('#checkoutError');
    err.textContent = '';
    const f = checkoutForm.elements;
    const name = f.name.value.trim(), email = f.email.value.trim(), phone = f.phone.value.trim();
    const method = deliveryMethod(), address = f.address.value.trim();
    if (!name || !phone || !/^\S+@\S+\.\S+$/.test(email)) { err.textContent = 'Please enter your name, phone number and a valid email address.'; return; }
    if (method === 'delivery' && address.length < 8) { err.textContent = 'Please enter your full delivery address.'; return; }

    const btn = $('#checkoutSubmit');
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = 'Taking you to PayFast…';
    try {
      const res = await fetch('/api/payfast-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cartLines().map(l => ({ id: l.item.id, qty: l.item.qty })),
          customer: { name, email, phone },
          delivery: { method, address }
        })
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || 'Could not start the payment.');
      window.WIW.payfastRedirect(out);
    } catch (ex) {
      err.textContent = ex.message || 'Something went wrong. Please try again.';
      btn.disabled = false; btn.textContent = label;
    }
  });

  /* ---------- return from PayFast ---------- */
  function handleReturn() {
    const q = new URLSearchParams(location.search);
    const status = q.get('payment');
    if (!status) return;
    const type = q.get('type');
    const banner = $('#payBanner');
    if (status === 'success') {
      if (type === 'order') { cart = []; saveCart(); }
      banner.className = 'pay-banner ok';
      banner.textContent = type === 'booking'
        ? 'Thank you! Your booking fee is being confirmed. We will contact you on WhatsApp or email to confirm your appointment.'
        : 'Thank you for your order! Your payment is being confirmed and we will be in touch about collection or delivery.';
    } else {
      banner.className = 'pay-banner warn';
      banner.textContent = 'Your payment was cancelled and you have not been charged. You can try again whenever you are ready.';
    }
    banner.hidden = false;
    banner.insertAdjacentHTML('beforeend', ' <button type="button" aria-label="Dismiss">&times;</button>');
    banner.querySelector('button').addEventListener('click', () => { banner.hidden = true; });
    history.replaceState(null, '', location.pathname + location.hash);
  }

  /* ---------- load ---------- */
  async function init() {
    renderCart();
    handleReturn();
    try {
      const c = await window.WIW.config();
      if (c && typeof c.shippingFee === 'number') shippingFee = c.shippingFee;
      products = await window.WIW.rest('wiw_products?select=*&active=eq.true&order=sort_order.asc,created_at.asc');
      products.forEach(p => { p.price = Number(p.price); p.stock = Number(p.stock) || 0; });
      // drop anything in the bag that no longer exists / is out of stock, and cap quantities
      cart = cart.filter(i => { const p = byId(i.id); return p && p.stock > 0; });
      cart.forEach(i => { i.qty = Math.min(i.qty, maxFor(byId(i.id))); });
      saveCart();
      renderGrid();
      renderCart();
    } catch (err) {
      console.error('Store failed to load:', err);
      grid.innerHTML = '<p class="store-status">We couldn\'t load the store right now. Please refresh, or message us on WhatsApp to order.</p>';
    }
  }
  init();
})();
